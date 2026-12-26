import { useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {useSupabaseQuery} from '@/hooks/useSupabaseQuery';
import { toast } from 'sonner';

export interface ScheduledLecture {
  id: string;
  module_id: string;
  lecturer_id: string;
  tenant_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room: string;
  color: string;
  is_active: boolean;
  academic_year: string;
  semester: number;
  recurrence: string;
  effective_from: string;
  effective_until: string | null;
  notes: string | null;
  change_reason?: string;
  cohort_reference?: string|null;
  created_at: string;
  updated_at: string;
}

export interface LectureWithModule extends ScheduledLecture {
  module_title: string;
  module_code: string | null;
  programme_title: string;
  lecturer_name?: string;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TIME_SLOTS = [
  { start: '09:00', end: '10:30', label: '09:00–10:30' },
  { start: '10:30', end: '12:00', label: '10:30–12:00' },
  { start: '14:00', end: '15:30', label: '14:00–15:30' },
  { start: '15:30', end: '17:00', label: '15:30–17:00' },
  { start: '18:00', end: '19:30', label: '18:00–19:30' },
  { start: '19:30', end: '21:00', label: '19:30–21:00' },
];

export { DAY_NAMES, TIME_SLOTS };

export function useScheduledLectures(retainOnRefresh = false) {
  const { user } = useAuth();
  const {data,loading,error,refetch:fetchLectures}=useSupabaseQuery('scheduled_lectures',{
    retainOnRefresh,
    enabled:!!user?.id&&!!user?.tenantId,
    select:'*, modules!inner(title, code, programme_id, programmes!inner(title))',
    filters:[{column:'tenant_id',operator:'eq',value:user?.tenantId},{column:'is_active',operator:'eq',value:true},...(user?.role==='lecturer'?[{column:'lecturer_id',operator:'eq' as const,value:user.id}]:[])],
    orderBy:{column:'day_of_week',ascending:true},
  });
  const lectures=useMemo<LectureWithModule[]>(()=>data.map(row=>{
    const joined=row as unknown as ScheduledLecture & {modules?:{title:string;code:string|null;programmes?:{title:string}}};
    return {...joined,module_title:joined.modules?.title||'',module_code:joined.modules?.code||null,programme_title:joined.modules?.programmes?.title||''};
  }),[data]);
  useEffect(()=>{
    if(!user?.id||!user.tenantId)return;
    const channel=supabase.channel(`scheduled_lectures_${user.id}_${user.tenantId}`)
      .on('postgres_changes',{event:'*',schema:'public',table:'scheduled_lectures',filter:`tenant_id=eq.${user.tenantId}`},()=>{void fetchLectures();}).subscribe();
    return()=>{void supabase.removeChannel(channel);};
  },[user?.id,user?.tenantId,fetchLectures]);

  // Group by day for timetable view
  const timetable = useMemo(() => {
    return DAY_NAMES.map((day, i) => ({
      day,
      dayIndex: i + 1,
      lectures: lectures.filter(l => l.day_of_week === i + 1).sort((a, b) => a.start_time.localeCompare(b.start_time)),
    }));
  }, [lectures]);

  // My lectures (for current user)
  const myLectures = useMemo(() => {
    if (!user) return [];
    if (user.role === 'lecturer') {
      return lectures.filter(l => l.lecturer_id === user.id);
    }
    return lectures;
  }, [lectures, user]);

  // Detect conflicts (same lecturer, same slot)
  const conflicts = useMemo(() => {
    const seen = new Map<string, LectureWithModule[]>();
    lectures.forEach(l => {
      const key = `${l.lecturer_id}-${l.day_of_week}-${l.start_time}`;
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key)!.push(l);
    });
    return Array.from(seen.entries())
      .filter(([_, v]) => v.length > 1)
      .map(([key, items]) => ({ key, lectures: items }));
  }, [lectures]);

  // Auto-schedule a module
  const autoSchedule = async (moduleId: string, lecturerId: string, tenantId: string, color?: string) => {
    try {
      const { data, error } = await supabase.rpc('auto_schedule_module', {
        _module_id: moduleId,
        _lecturer_id: lecturerId,
        _tenant_id: tenantId,
        _color: color || '#3b82f6',
      });
      if (error) throw error;
      toast.success(`Scheduled ${(data as any)?.slots_assigned || 0} of 8 lecture slots`);
      await fetchLectures();
      return data;
    } catch (e: any) {
      toast.error('Scheduling failed: ' + e.message);
      return null;
    }
  };

  // Manual add
  const addLecture = async (lecture: Partial<ScheduledLecture>) => {
    try {
      const { error } = await supabase.from('scheduled_lectures').insert(lecture as any);
      if (error) {
        if (error.message.includes('idx_no_lecturer_conflict')) {
          toast.error('Conflict: Lecturer already has a class at this time');
        } else if (error.message.includes('idx_no_room_conflict')) {
          toast.error('Conflict: Room already booked at this time');
        } else {
          toast.error(error.message);
        }
        return false;
      }
      toast.success('Lecture scheduled');
      await fetchLectures();
      return true;
    } catch (e: any) {
      toast.error(e.message);
      return false;
    }
  };

  const updateLecture = async (id: string, updatedAt: string, changes: Partial<ScheduledLecture>) => {
    const {data,error}=await supabase.from('scheduled_lectures').update(changes as any).eq('id',id).eq('updated_at',updatedAt).select('id').single();
    if(error||!data){toast.error(error?.code==='23P01'?'This overlaps a lecturer, module, cohort or room booking.':'Save was not confirmed. Another person may have changed this class. Refresh and try again.');return false;}
    toast.success(changes.is_active===false?'Class cancelled':'Timetable updated');await fetchLectures();return true;
  };
  // Remove lecture
  const removeLecture = async (id: string, reason='Cancelled by the teaching team') => {
    const { error } = await supabase.from('scheduled_lectures').update({ is_active: false, change_reason:reason } as any).eq('id', id);
    if (error) toast.error(error.message);
    else {
      toast.success('Lecture removed');
      await fetchLectures();
    }
  };

  return { lectures, myLectures, timetable, conflicts, loading, error, autoSchedule, addLecture, updateLecture, removeLecture, refetch: fetchLectures };
}
