import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, School, Video } from 'lucide-react';
import './StudyRoutes.css';

const routes = [
  ['tuition','School tuition'], ['ielts','IELTS'], ['acca','ACCA'], ['technology','Technology'],
] as const;

export function StudyRoutes() {
  const [mode,setMode] = useState('online');
  const place = mode === 'online' ? 'online' : 'in Jhelum';
  return (
    <section aria-label="Study routes" className="up-routes">
      <div className="up-routes-top">
        <h2>Where will you study?</h2>
        <div role="group" aria-label="Study location">
          <button type="button" aria-pressed={mode === 'online'} onClick={()=>setMode('online')}>
            <Video size={18} aria-hidden="true"/>Online
          </button>
          <button type="button" aria-pressed={mode === 'jhelum'} onClick={()=>setMode('jhelum')}>
            <School size={18} aria-hidden="true"/>Jhelum
          </button>
        </div>
      </div>
      <p aria-live="polite" aria-atomic="true">Explore popular subjects {place}</p>
      <div className="up-subjects">
        {routes.map(([slug,label]) => (
          <Link key={slug} to={'/'+mode+'/'+slug} aria-label={label+' '+place}>
            {label}<ArrowRight size={18} aria-hidden="true"/>
          </Link>
        ))}
      </div>
    </section>
  );
}
