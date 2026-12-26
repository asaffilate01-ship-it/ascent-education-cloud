import SkipToContent from '@/components/SkipToContent';
import SecurityWorkspace from '@/pages/security/SecurityWorkspace';
import NativeBridge from '@/components/native/NativeBridge';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation, useParams } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import RoleGuard from "@/components/RoleGuard";
import RecruitmentVerification from "@/components/auth/RecruitmentVerification";
import CookieConsent from "@/components/CookieConsent";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import ErrorBoundary from "@/components/ErrorBoundary";
import { lazy, Suspense } from "react";
const SchoolHub = lazy(() => import("./SchoolHub"));
const SecurityCommandCentre = lazy(() => import('./pages/security/SecurityCommandCentre'));
const CentreSecurity = lazy(() => import('./pages/security/CentreSecurity'));
const VisitorReception = lazy(() => import('./pages/security/VisitorReception'));
const MusterMode = lazy(() => import('./pages/security/MusterMode'));
const CentreFacilities = lazy(() => import('./pages/security/CentreFacilities'));
import MobileBottomNav from "@/components/MobileBottomNav";
import { studyDestinations } from "@/lib/studyDestinations";
import RouteIndexing from '@/components/RouteIndexing';
import ScrollToTop from "@/components/ScrollToTop";
const FamilySharing = lazy(() => import('./pages/student/FamilySharing'));
// Study tutor temporarily withheld from all app surfaces until launch approval.

// Auth
const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
import { canShowDemo } from './lib/demoAccess';
const DemoPage = (import.meta.env.DEV || import.meta.env.VITE_UNIPATHWAY_DEMO_PROJECT_REF) && canShowDemo()
  ? lazy(() => import("./pages/auth/DemoPage")) : null;
const GuardianStaffDesk = lazy(() => import("./pages/parent/GuardianStaffDesk"));
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./pages/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));

// UniPathway marketing (canonical)
const PromoHome = lazy(() => import("./pages/promo/PromoHome"));
const JanuaryFeeGuide = lazy(() => import("./pages/promo/JanuaryFeeGuide"));
const IntroductoryLearning = lazy(() => import("./pages/promo/IntroductoryLearning"));
const AcquisitionLanding = lazy(() => import("./pages/promo/AcquisitionLanding"));
const CreativeCrafts = lazy(() => import("./pages/promo/CreativeCrafts"));

const LearningOverview = lazy(() => import("./pages/learning/LearningOverview"));
const TenantLandingPage = lazy(() => import("./pages/tenant/TenantLandingPage"));
const TenantAboutPage = lazy(() => import("./pages/tenant/TenantAboutPage"));
const TenantCoursesPage = lazy(() => import("./pages/tenant/TenantCoursesPage"));
const TenantContactPage = lazy(() => import("./pages/tenant/TenantContactPage"));
const GermanyPathway = lazy(() => import("./pages/tenant/GermanyPathway"));
const UKPathway = lazy(() => import("./pages/tenant/UKPathway"));
const PathwaysCompare = lazy(() => import("./pages/tenant/PathwaysCompare"));
const ApplyStart = lazy(() => import("./pages/promo/ApplyStart"));
const ConsultationRequest = lazy(() => import("./pages/promo/ConsultationRequest"));
const DestinationApply = lazy(() => import("./pages/tenant/apply/DestinationApply"));
const IELTSPreparationPage = lazy(() => import("./pages/ielts/IELTSPreparationPage"));
const IELTSAcademy = lazy(() => import("./pages/ielts/IELTSAcademy"));
const IELTSMockOpsPage = lazy(() => import("./pages/ielts/IELTSMockOpsPage"));

// Tenant admin
const TenantAdminDashboard = lazy(() => import("./pages/tenant/TenantAdminDashboard"));
const TenantBranding = lazy(() => import("./pages/tenant/TenantBranding"));
const TenantPageBuilder = lazy(() => import("./pages/tenant/TenantPageBuilder"));
const TenantDomainSettings = lazy(() => import("./pages/tenant/TenantDomainSettings"));

// Landlord / Superadmin
const LandlordDashboard = lazy(() => import("./pages/landlord/LandlordDashboard"));
const CentreDirectory = lazy(() => import("./pages/landlord/CentreDirectory"));
const FranchiseControlCentre = lazy(() => import("./pages/landlord/FranchiseControlCentre"));
const TenantOnboarding = lazy(() => import("./pages/landlord/TenantOnboarding"));
const SuperadminPlatform = lazy(() => import("./pages/superadmin/SuperadminPlatform"));

// Director
const CentreDirectorDashboard = lazy(() => import("./pages/director/CentreDirectorDashboard"));
const TechLabAssignments = lazy(() => import("./pages/director/TechLabAssignments"));
const CourseFactory = lazy(() => import("./pages/director/CourseFactory"));
const ProgrammeManagement = lazy(() => import("./pages/director/ProgrammeManagement"));
const StaffManagement = lazy(() => import("./pages/director/StaffManagement"));
const StaffAccessManager = lazy(() => import("./pages/office/StaffAccessManager"));
const OfficeStaffDashboard = lazy(() => import("./pages/office/OfficeStaffDashboard"));
const RecruitmentQueue = lazy(() => import("./pages/office/RecruitmentQueue"));
const RecruitmentEvidence = lazy(() => import("./pages/office/RecruitmentEvidence"));
const OfficeCompliancePreparation = lazy(() => import("./pages/office/OfficeCompliancePreparation"));
const DirectorAgentAllocationOverview = lazy(() => import("./pages/director/DirectorAgentAllocationOverview"));
const TechLabAccessGate = lazy(() => import("./components/labs/TechLabAccessGate"));
const StudentManagement = lazy(() => import("./pages/director/StudentManagement"));

// Ops portals
const AdmissionsCRM = lazy(() => import("./pages/admissions/AdmissionsCRM"));
const AdmissionsReviewDesk = lazy(() => import("./pages/admissions/AdmissionsReviewDesk"));
const QADashboard = lazy(() => import("./pages/qa/QADashboard"));
const IqaSamplingReadiness = lazy(() => import('./pages/qa/IqaSamplingReadiness'));
const PaymentOperations = lazy(() => import("./pages/finance/PaymentOperations"));
const SponsorFundingDesk = lazy(() => import('./pages/funding/SponsorFundingDesk'));
const FinanceDashboard = lazy(() => import("./pages/finance/FinanceDashboard"));
const ExamsDashboard = lazy(() => import("./pages/exams/ExamsDashboard"));
const ExamSessionOperations = lazy(() => import("./pages/exams/ExamSessionOperations"));
const ExamCandidateRoster = lazy(() => import("./pages/exams/ExamCandidateRoster"));
const ProgressionDashboard = lazy(() => import("./pages/progression/ProgressionDashboard"));
const KnowledgeLibrary = lazy(() => import("./pages/knowledge/KnowledgeLibrary"));
const EducationIntelligence = lazy(() => import("./pages/analytics/EducationIntelligence"));
const ProductionReadiness = lazy(() => import("./pages/superadmin/ProductionReadiness"));
const SupportDesk = lazy(() => import("./pages/progression/SupportDesk"));
const GlobalEducationPartners = lazy(() => import("./pages/progression/GlobalEducationPartners"));
const WorkforceProjectsPage = lazy(() => import("./pages/progression/WorkforceProjectsPage"));
const EducationPartnershipReadiness = lazy(() => import("./pages/progression/EducationPartnershipReadiness"));
const Placements = lazy(() => import("./pages/careers/Placements"));
const CaseFiles = lazy(() => import("./pages/CaseFiles"));
const RoleWorkspace = lazy(() => import("./pages/RoleWorkspace"));
const AttendanceCorrections = lazy(() => import("./pages/attendance/AttendanceCorrections"));
const AttendanceDashboard = lazy(() => import("./pages/attendance/AttendanceDashboard"));
const AnalyticsDashboard = lazy(() => import("./pages/analytics/AnalyticsDashboard"));
const RoleAnalyticsDashboard = lazy(() => import("./pages/analytics/RoleAnalyticsDashboard"));
const MarketingDashboard = lazy(() => import("./pages/marketing/MarketingDashboard"));
const MarketingLeadInsights = lazy(() => import("./pages/marketing/MarketingLeadInsights"));
const MicrosoftEducationAdmin = lazy(() => import("./pages/settings/MicrosoftEducationAdmin"));
const TeamsTeachingDesk = lazy(() => import("./pages/classroom/TeamsTeachingDesk"));
const LiveClassroom = lazy(() => import("./pages/classroom/TeamsClassroom"));
const ClassroomStudio = lazy(() => import("./pages/classroom/ClassroomStudio"));
const MediaProductionHub = lazy(() => import("./pages/classroom/MediaProductionHub"));
const ClassroomHost = lazy(() => import("./pages/classroom/ClassroomHost"));
const ClassroomDevices = lazy(() => import("./pages/classroom/ClassroomDevices"));
const LiveClassScheduler = lazy(() => import("./pages/classroom/LiveClassScheduler"));
const ClassReleaseManager = lazy(() => import("./pages/classroom/ClassReleaseManager"));
const WhiteboardStudio = lazy(() => import("./pages/classroom/WhiteboardStudio"));
const LiveWhiteboard = lazy(() => import("./pages/classroom/LiveWhiteboard"));
const LectureDiscussion = lazy(() => import("./pages/classroom/LectureDiscussion"));
const MicrosoftAccountCentre = lazy(() => import("./pages/student/MicrosoftAccountCentre"));
const LessonArchive = lazy(() => import("./pages/student/LessonArchive"));
const ModuleMaterials = lazy(() => import("./pages/learning/ModuleMaterials"));
const CourseContentHub = lazy(() => import("./pages/learning/CourseContentHub"));
const CourseSpecifications = lazy(() => import("./pages/learning/CourseSpecifications"));

// Student
const StudentDashboard = lazy(() => import("./pages/student/StudentDashboard"));
const StudentStudyTools = lazy(() => import("./pages/student/StudentStudyTools"));
const StudentQSLab = lazy(() => import("./pages/student/StudentQSLab"));
const StudentTradingLab = lazy(() => import("./pages/student/StudentTradingLab"));
const STEMCoachAccess = lazy(() => import("./pages/student/STEMCoachAccess"));
const LearningDownloads = lazy(() => import('./pages/learning/LearningDownloads'));
const LessonWorkspace = lazy(() => import('./pages/learning/LessonWorkspace'));
const LessonBuilder = lazy(() => import('./pages/learning/LessonBuilder'));
const ModuleOverview = lazy(() => import('./pages/learning/ModuleOverview'));
const StudentCourses = lazy(() => import("./pages/student/StudentCourses"));
const StudentApplications = lazy(() => import("./pages/student/StudentApplications"));
const LearningPlans = lazy(() => import("./pages/tuition/LearningPlans"));
const DirectorTuitionProgress = lazy(() => import("./pages/tuition/DirectorTuitionProgress"));
const GuardianLearning = lazy(() => import("./pages/tuition/GuardianLearning"));
const CourseFinder = lazy(() => import('./pages/promo/CourseFinder'));
const FamilyPathway = lazy(() => import('./pages/promo/FamilyPathway'));
const Prospectus = lazy(() => import('./pages/promo/Prospectus'));
const TuitionAcademy = lazy(() => import("./pages/tuition/TuitionAcademy"));
const StudentCoursework = lazy(() => import("./pages/student/StudentCoursework"));
const StudentReleasedResults = lazy(() => import("./pages/student/StudentReleasedResults"));
const StudentAssessmentAppeals = lazy(() => import("./pages/student/StudentAssessmentAppeals"));
const StudentLibrary = lazy(() => import("./pages/student/StudentLibrary"));
const StudentCareer = lazy(() => import("./pages/student/StudentCareer"));
const CareerMarketplace = lazy(() => import("./pages/careers/CareerMarketplace"));
const PublicVacancyReview = lazy(() => import("./pages/director/PublicVacancyReview"));
const EmployerPartnershipsPage = lazy(() => import("./pages/director/EmployerPartnershipsPage"));
const GlobalProgression = lazy(() => import("./pages/progression/GlobalProgression"));
const StudentLife = lazy(() => import("./pages/student/StudentLife"));
const StudentFees = lazy(() => import("./pages/student/StudentFees"));

// Lecturer
const LecturerDashboard = lazy(() => import("./pages/lecturer/LecturerDashboard"));
const LecturerDeliveryReadiness = lazy(() => import("./pages/lecturer/LecturerDeliveryReadiness"));
const LecturerTeaching = lazy(() => import("./pages/lecturer/LecturerTeaching"));
const LecturerAssessmentBriefs = lazy(() => import("./pages/lecturer/LecturerAssessmentBriefs"));
const LecturerAttendance = lazy(() => import("./pages/lecturer/LecturerAttendance"));
const IndependentMarkerQueue = lazy(() => import("./pages/assessor/IndependentMarkerQueue"));
const AssessmentManager = lazy(() => import("./pages/programme/AssessmentManager"));
const QualityAssessmentApproval = lazy(() => import("./pages/qa/QualityAssessmentApproval"));
const AppealReviewerQueue = lazy(() => import("./pages/qa/AppealReviewerQueue"));
const AssessmentAppealManagement = lazy(() => import("./pages/programme/AssessmentAppealManagement"));
const CentreSyllabusPlanner = lazy(() => import("./pages/programme/CentreSyllabusPlanner"));
const AwardingBodyDashboard = lazy(() => import("./pages/eqa/AwardingBodyDashboard"));

// External + shared
const CommunicationsWorkspace = lazy(() => import("./pages/messaging/CommunicationsWorkspace"));
const MessagingInbox = lazy(() => import("./pages/messaging/MessagingInbox"));
const NotificationCentre = lazy(() => import("./pages/notifications/NotificationCentre"));
const SettingsPage = lazy(() => import("./pages/settings/SettingsPage"));
const AgentDashboard = lazy(() => import("./pages/agent/AgentDashboard"));
const AgentNetworkWorkspace = lazy(() => import("./pages/agent/AgentNetworkWorkspace"));
const AgentGovernanceWorkspace = lazy(() => import("./pages/agent/AgentGovernanceWorkspace"));
const AgentCommissionStatement = lazy(() => import("./pages/agent/AgentCommissionStatement"));
const AgentResources = lazy(() => import("./pages/agent/AgentResources"));
const UniversityPartnerPortal = lazy(() => import("./pages/partner/UniversityPartnerPortal"));
const EmployerPortal = lazy(() => import("./pages/employer/EmployerPortal"));

// Legal + misc
const PrivacyPolicyPage = lazy(() => import("./pages/legal/PrivacyPolicyPage"));
const TermsOfServicePage = lazy(() => import("./pages/legal/TermsOfServicePage"));
const CookiePolicyPage = lazy(() => import("./pages/legal/CookiePolicyPage"));
const DisclaimerPage = lazy(() => import("./pages/legal/DisclaimerPage"));
const BlogListPage = lazy(() => import("./pages/blog/BlogListPage"));
const BlogPostPage = lazy(() => import("./pages/blog/BlogPostPage"));
const StudentOnboarding = lazy(() => import("./pages/onboarding/StudentOnboarding"));
const LecturerOnboarding = lazy(() => import("./pages/onboarding/LecturerOnboarding"));
const StudyPriorities = lazy(() => import("./pages/promo/StudyPriorities"));
const EducationCentreHub = lazy(() => import("./pages/promo/EducationCentreHub"));
const SchoolPartnerships = lazy(() => import("./pages/promo/SchoolPartnerships"));
const FoundationScholarships = lazy(() => import("./pages/promo/FoundationScholarships"));
const OpportunityFundDashboard = lazy(() => import("./pages/director/OpportunityFundDashboard"));
const UniversityProgressionDirectory = lazy(() => import("./pages/promo/UniversityProgressionDirectory"));
const WorkforceDevelopment = lazy(() => import("./pages/promo/WorkforceDevelopment"));
const QuantitySurveying = lazy(() => import("./pages/promo/QuantitySurveying"));
const TradingAcademy = lazy(() => import("./pages/promo/TradingAcademy"));
const AcademyPage = lazy(() => import("./pages/promo/AcademyPage"));
const InternationalStudy = lazy(() => import("./pages/promo/InternationalStudy"));
const StudyDestinationPage = lazy(() => import("./pages/promo/StudyDestinationPage"));
const EuropeStudyDirectory = lazy(() => import("./pages/promo/EuropeStudyDirectory"));
const EuropeanCountryPage = lazy(() => import("./pages/promo/EuropeStudyDirectory").then(m => ({ default: m.EuropeanCountryPage })));
const BeautyAcademy = lazy(() => import("./pages/promo/BeautyAcademy"));
const BeautyAccreditationDashboard = lazy(() => import("./pages/director/BeautyAccreditationDashboard"));
const QualificationsCatalogue = lazy(() => import("./pages/promo/QualificationsCatalogue"));
const GermanPreparation = lazy(() => import("./pages/promo/GermanPreparation"));
const FundedCourses = lazy(() => import("./pages/promo/FundedCourses"));
const Careers = lazy(() => import("./pages/promo/Careers"));
const Jobs = lazy(() => import("./pages/promo/Jobs"));
const January = lazy(() => import("./pages/planning/January"));
const TutorApply = lazy(() => import("./pages/promo/TutorApply"));
const StudyWithUs = lazy(() => import("./pages/promo/StudyWithUs"));
const TeachWithUs = lazy(() => import("./pages/promo/TeachWithUs"));
const StudentSupport = lazy(() => import("./pages/promo/StudentSupport"));
const ResidentialPlanner = lazy(() => import("./pages/residential/ResidentialPlanner"));
const ResidentialWeeks = lazy(() => import("./pages/residential/ResidentialWeeks"));
const AuditLog = lazy(() => import("./pages/audit/AuditLog"));
const MyActivityLog = lazy(() => import("./pages/audit/MyActivityLog"));
const ComplianceDashboard = lazy(() => import("./pages/compliance/ComplianceDashboard"));
const CentreComplianceReadiness = lazy(() => import("./pages/compliance/CentreComplianceReadiness"));
const ScheduleManager = lazy(() => import("./pages/schedule/ScheduleManager"));
const AcademicTimeline = lazy(() => import("./pages/schedule/AcademicTimeline"));
const ParentDashboard = lazy(() => import("./pages/parent/ParentDashboard"));
const CloudCodingSandbox = lazy(() => import("./pages/coding/CloudCodingSandbox"));
const ReportCardGenerator = lazy(() => import("./pages/reports/ReportCardGenerator"));
const AcademicCalendar = lazy(() => import("./pages/calendar/AcademicCalendar"));
const LessonPlanBuilder = lazy(() => import("./pages/lessons/LessonPlanBuilder"));
const LeaveManagement = lazy(() => import("./pages/leave/LeaveManagement"));
const HealthRecords = lazy(() => import("./pages/health/HealthRecords"));
const StudentWellbeing = lazy(() => import("./pages/student/StudentWellbeing"));
const WelfareSupportDesk = lazy(() => import("./pages/health/WelfareSupportDesk"));
const TransportTracking = lazy(() => import("./pages/transport/TransportTracking"));
const AIRecommendations = lazy(() => import("./pages/ai/AIRecommendations"));
const AICourseBuilder = lazy(() => import("./pages/ai/AICourseBuilder"));
const QuizDashboard = lazy(() => import("./pages/quiz/QuizDashboard"));
const ForumPage = lazy(() => import("./pages/forums/ForumPage"));
const LMSVirtualLabs = lazy(() => import("./pages/labs/LMSVirtualLabs"));
const LabProviderAdmin = lazy(() => import("./pages/labs/LabProviderAdmin"));
const LabLearningHub = lazy(() => import("./pages/labs/LabLearningHub"));
const LabInstructorPlanner = lazy(() => import("./pages/labs/LabInstructorPlanner"));
const TechLabStudio = lazy(() => import("./pages/labs/TechLabStudio"));
const LanguageLabStudio = lazy(() => import("./pages/labs/LanguageLabStudio"));
const LabTeachingConsole = lazy(() => import("./pages/labs/LabTeachingConsole"));
const ClassroomScreenSetup = lazy(() => import("./pages/labs/ClassroomScreenSetup"));
const CertificateVerification = lazy(() => import("./pages/verify/CertificateVerification"));
const IELTSStudyVerification = lazy(() => import("./pages/verify/IELTSStudyVerification"));
const PredictiveAnalytics = lazy(() => import("./pages/analytics/PredictiveAnalytics"));
const DocumentManagement = lazy(() => import("./pages/documents/DocumentManagement"));
const EmailCampaigns = lazy(() => import("./pages/marketing/EmailCampaigns"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ActionCentre = lazy(() => import("./pages/actions/ActionCentre"));

const queryClient = new QueryClient();

const P = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>{children}</ProtectedRoute>
);
const Landlord = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['superadmin']}>{children}</RoleGuard>
);
const Director = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['centre_director', 'superadmin']}>{children}</RoleGuard>
);
const Admissions = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['admissions_admin', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const Office = ({children}:{children:React.ReactNode})=>(
  <RoleGuard allowed={['office_admin','hr_officer','secretary']}>{children}</RoleGuard>
);
const LecturerR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['lecturer', 'programme_leader', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const Programme = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['programme_leader', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const AssessorR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['assessor', 'programme_leader', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const EQAR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['awarding_body_eqa', 'superadmin']}>{children}</RoleGuard>
);
const QA = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['iqa_officer', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const Exams = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['exams_officer', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const Finance = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['finance_officer', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const Marketing = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['marketing_officer', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const AgentR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['agent', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const LabLearnerR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['student', 'lecturer', 'programme_leader', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const LabTeacherR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['lecturer', 'programme_leader', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const StudentR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['student', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const PartnerR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['university_partner', 'superadmin']}>{children}</RoleGuard>
);
const EmployerR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['employer_partner', 'superadmin']}>{children}</RoleGuard>
);
const ParentR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['parent_guardian', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const WelfareR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['welfare_officer', 'student', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);
const ClassroomBoardR = ({ children }: { children: React.ReactNode }) => (
  <RoleGuard allowed={['student', 'lecturer', 'programme_leader', 'centre_director', 'superadmin']}>{children}</RoleGuard>
);

function LoadingFallback() {
  return (
    <main aria-busy="true" className="flex items-center justify-center min-h-dvh bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-10 h-10">
          <div className="absolute inset-0 rounded-full border-[3px] border-primary/15" />
          <div className="absolute inset-0 rounded-full border-[3px] border-primary border-t-transparent animate-spin" />
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold text-foreground">Loading</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Please wait…</p>
        </div>
      </div>
    </main>
  );
}

// UniPathway marketing lives at /tenant/unipathway; expose clean URLs that
// redirect into the tenant tree so the marketing pages still see :slug.
function RedirectToTenant({ suffix = "" }: { suffix?: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={`/tenant/unipathway${suffix}${search}${hash}`} replace />;
}
function ApplyRedirect() {
  const { destination } = useParams();
  return <Navigate to={`/tenant/unipathway/apply/${destination}`} replace />;
}

function AppRoutes() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <SkipToContent />
      <div id="app-content" tabIndex={-1}>
      <Routes>
        {/* ========== PUBLIC MARKETING (UniPathway) ========== */}
        <Route path="/" element={<PromoHome />} />
        <Route path="/find-a-course" element={<CourseFinder />} />
        <Route path="/fees" element={<JanuaryFeeGuide />} />
        <Route path="/january" element={<January />} />
        <Route path="/january/tutor" element={<TutorApply guided />} />
        <Route path="/admissions/trial-requests" element={<RoleGuard allowed={['admissions_admin','centre_director']}><January staff /></RoleGuard>} />
        <Route path="/landlord/january" element={<Landlord><January staff /></Landlord>} />
        <Route path="/free-trial" element={<IntroductoryLearning kind="trial" />} />
        <Route path="/jhelum/open-day" element={<IntroductoryLearning kind="visit" />} />
        <Route path="/online" element={<AcquisitionLanding market="pakistan" />} />
        <Route path="/jhelum" element={<AcquisitionLanding market="jhelum" />} />
        <Route path="/online/tuition" element={<AcquisitionLanding market="pakistan" programme="tuition" />} />
        <Route path="/online/ielts" element={<AcquisitionLanding market="pakistan" programme="ielts" />} />
        <Route path="/online/acca" element={<AcquisitionLanding market="pakistan" programme="acca" />} />
        <Route path="/online/technology" element={<AcquisitionLanding market="pakistan" programme="technology" />} />
        <Route path="/jhelum/tuition" element={<AcquisitionLanding market="jhelum" programme="tuition" />} />
        <Route path="/jhelum/ielts" element={<AcquisitionLanding market="jhelum" programme="ielts" />} />
        <Route path="/jhelum/acca" element={<AcquisitionLanding market="jhelum" programme="acca" />} />
        <Route path="/jhelum/technology" element={<AcquisitionLanding market="jhelum" programme="technology" />} />
        <Route path="/index" element={<Navigate to="/" replace />} />
        <Route path="/about" element={<RedirectToTenant suffix="/about" />} />
        <Route path="/study" element={<StudyPriorities />} />
        <Route path="/education-centre" element={<EducationCentreHub />} />
        <Route path="/europe" element={<EuropeStudyDirectory />} />
        <Route path="/europe/:slug" element={<EuropeanCountryPage />} />
        <Route path="/school-partners" element={<SchoolPartnerships />} />
        <Route path="/scholarships" element={<FoundationScholarships />} />
        <Route path="/university-progression" element={<UniversityProgressionDirectory />} />
        <Route path="/tech-academy" element={<AcademyPage kind="tech" />} />
        <Route path="/finance-academy" element={<AcademyPage kind="finance" />} />
        <Route path="/trading-academy" element={<TradingAcademy />} />
        <Route path="/quantity-surveying" element={<QuantitySurveying />} />
        <Route path="/international-study" element={<InternationalStudy />} />
        <Route path="/international-study/:destination" element={<InternationalStudy />} />
        <Route path="/pakistan" element={<StudyDestinationPage destination={studyDestinations.pakistan} />} />
        <Route path="/usa" element={<StudyDestinationPage destination={studyDestinations.usa} />} />
        <Route path="/canada" element={<StudyDestinationPage destination={studyDestinations.canada} />} />
        <Route path="/australia" element={<StudyDestinationPage destination={studyDestinations.australia} />} />
        <Route path="/beauty-aesthetics" element={<BeautyAcademy />} />
        <Route path="/creative-crafts" element={<CreativeCrafts />} />

        <Route path="/qualifications" element={<QualificationsCatalogue />} />
        <Route path="/german-preparation" element={<GermanPreparation />} />
        <Route path="/funded-courses" element={<FundedCourses />} />
        <Route path="/careers" element={<Careers />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/study-with-us" element={<StudyWithUs />} />
        <Route path="/teach-with-us" element={<TeachWithUs />} />
        <Route path="/teach-with-us/apply" element={<TutorApply />} />
        <Route path="/student-support" element={<StudentSupport />} />
        <Route path="/wellbeing/anonymous" element={<StudentWellbeing anonymousOnly />} />
        <Route path="/courses" element={<RedirectToTenant suffix="/courses" />} />
        <Route path="/tuition/class-9" element={<FamilyPathway slug="class-9" />} />
        <Route path="/tuition/class-10" element={<FamilyPathway slug="class-10" />} />
        <Route path="/tuition/class-11" element={<FamilyPathway slug="class-11" />} />
        <Route path="/tuition/class-12" element={<FamilyPathway slug="class-12" />} />
        <Route path="/tuition/matric" element={<FamilyPathway slug="matric" />} />
        <Route path="/tuition/fsc" element={<FamilyPathway slug="fsc" />} />
        <Route path="/tuition/ics" element={<FamilyPathway slug="ics" />} />
        <Route path="/tuition/icom" element={<FamilyPathway slug="icom" />} />
        <Route path="/tuition/o-levels" element={<FamilyPathway slug="o-levels" />} />
        <Route path="/tuition/igcse" element={<FamilyPathway slug="igcse" />} />
        <Route path="/tuition/edexcel" element={<FamilyPathway slug="edexcel" />} />
        <Route path="/tuition/as-levels" element={<FamilyPathway slug="as-levels" />} />
        <Route path="/tuition/a-levels" element={<FamilyPathway slug="a-levels" />} />
        <Route path="/tuition/exam-revision" element={<FamilyPathway slug="exam-revision" />} />
        <Route path="/tuition/private-candidates" element={<FamilyPathway slug="private-candidates" />} />
        <Route path="/tuition/plan" element={<FamilyPathway />} />
        <Route path="/prospectus" element={<Prospectus />} />
        <Route path="/tuition" element={<LearningOverview kind="tuition" />} />
        <Route path="/employer-learning" element={<LearningOverview kind="employer" />} />
        <Route path="/workforce-development" element={<WorkforceDevelopment />} />
        <Route path="/contact" element={<RedirectToTenant suffix="/contact" />} />
        <Route path="/germany" element={<RedirectToTenant suffix="/germany" />} />
        <Route path="/uk" element={<RedirectToTenant suffix="/uk" />} />
        <Route path="/pathways" element={<RedirectToTenant suffix="/pathways" />} />
        <Route path="/apply" element={<ApplyStart />} />
        <Route path="/consultation" element={<ConsultationRequest />} />
        <Route path="/ielts-preparation" element={<IELTSPreparationPage />} />
        <Route path="/apply/:destination" element={<ApplyRedirect />} />
        <Route path="/tenant/:slug/apply" element={<Navigate to="/apply" replace />} />


        <Route path="/tenant/:slug" element={<TenantLandingPage />} />
        <Route path="/tenant/:slug/courses" element={<TenantCoursesPage />} />
        <Route path="/tenant/:slug/about" element={<TenantAboutPage />} />
        <Route path="/tenant/:slug/contact" element={<TenantContactPage />} />
        <Route path="/tenant/:slug/germany" element={<GermanyPathway />} />
        <Route path="/tenant/:slug/uk" element={<UKPathway />} />
        <Route path="/tenant/:slug/pathways" element={<PathwaysCompare />} />
        <Route path="/tenant/:slug/apply/:destination" element={<DestinationApply />} />

        {/* ========== AUTH + LEGAL + UTILITIES ========== */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/demo" element={DemoPage ? <DemoPage /> : <Navigate replace to="/" />} />
        <Route path="/demo/*" element={<Navigate replace to="/" />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsOfServicePage />} />
        <Route path="/cookies" element={<CookiePolicyPage />} />
        <Route path="/disclaimer" element={<DisclaimerPage />} />
        <Route path="/blog" element={<BlogListPage />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/verify" element={<CertificateVerification />} />
        <Route path="/verify/ielts-study-time" element={<IELTSStudyVerification />} />
        <Route path="/security" element={<RoleGuard allowed={['security_officer','centre_director','superadmin']}><SecurityWorkspace /></RoleGuard>} />
        <Route path="/security/operations" element={<RoleGuard allowed={['security_officer','centre_director','superadmin']}><SecurityCommandCentre /></RoleGuard>} />
        <Route path="/security/centre" element={<RoleGuard allowed={['security_officer','centre_director','superadmin']}><CentreSecurity /></RoleGuard>} />
        <Route path="/security/visitors" element={<RoleGuard allowed={['security_officer','centre_director','superadmin']}><VisitorReception /></RoleGuard>} />
        <Route path="/security/facilities" element={<RoleGuard allowed={['security_officer','centre_director','superadmin']}><CentreFacilities /></RoleGuard>} />
        <Route path="/security/muster" element={<RoleGuard allowed={['security_officer','centre_director','superadmin']}><MusterMode /></RoleGuard>} />
        <Route path="/live-classroom" element={<P><LiveClassroom /></P>} />

        {/* ========== LANDLORD ========== */}
        <Route path="/landlord" element={<Landlord><LandlordDashboard /></Landlord>} />
        <Route path="/landlord/centres" element={<Landlord><CentreDirectory /></Landlord>} />
        <Route path="/landlord/franchises" element={<Landlord><FranchiseControlCentre /></Landlord>} />
        <Route path="/landlord/employers" element={<Landlord><EmployerPartnershipsPage /></Landlord>} />
        <Route path="/landlord/users" element={<Landlord><StaffManagement /></Landlord>} />
        <Route path="/landlord/staff-access" element={<Landlord><StaffAccessManager /></Landlord>} />
        <Route path="/landlord/finance" element={<Landlord><FinanceDashboard /></Landlord>} />
        <Route path="/landlord/subscriptions" element={<Landlord><SuperadminPlatform /></Landlord>} />
        <Route path="/landlord/compliance" element={<Landlord><CentreComplianceReadiness /></Landlord>} />
        <Route path="/landlord/onboarding" element={<Landlord><CentreDirectory /></Landlord>} />
        <Route path="/landlord/knowledge" element={<Landlord><KnowledgeLibrary /></Landlord>} />
        <Route path="/landlord/course-content" element={<Landlord><CourseContentHub /></Landlord>} />
        <Route path="/landlord/specifications" element={<Landlord><CourseSpecifications /></Landlord>} />
        <Route path="/landlord/education-intelligence" element={<Landlord><EducationIntelligence /></Landlord>} />
        <Route path="/landlord/readiness" element={<Landlord><ProductionReadiness /></Landlord>} />
        <Route path="/landlord/opportunity-fund" element={<Landlord><OpportunityFundDashboard /></Landlord>} />
        <Route path="/landlord/beauty-accreditation" element={<Landlord><BeautyAccreditationDashboard /></Landlord>} />
        <Route path="/landlord/application-support" element={<Landlord><SupportDesk /></Landlord>} />
        <Route path="/landlord/global-partners" element={<Landlord><GlobalEducationPartners /></Landlord>} />
        <Route path="/landlord/education-partnerships" element={<Landlord><EducationPartnershipReadiness /></Landlord>} />
        <Route path="/landlord/audit" element={<Landlord><AuditLog /></Landlord>} />
        <Route path="/landlord/infrastructure" element={<Landlord><SuperadminPlatform /></Landlord>} />
        <Route path="/landlord/settings" element={<Landlord><SettingsPage /></Landlord>} />

        <Route path="/lecturer/attendance-corrections" element={<LecturerR><AttendanceCorrections /></LecturerR>} />
        <Route path="/director/attendance-corrections" element={<Director><AttendanceCorrections /></Director>} />
        <Route path="/landlord/attendance-corrections" element={<Landlord><AttendanceCorrections /></Landlord>} />
        {/* ========== CENTRE DIRECTOR ========== */}
        <Route path="/director/microsoft-education" element={<Director><MicrosoftEducationAdmin /></Director>} />
        <Route path="/director/cloud-lab-operations" element={<RoleGuard allowed={['centre_director']}><LabProviderAdmin /></RoleGuard>} />
        <Route path="/director/managed-labs" element={<Director><LMSVirtualLabs /></Director>} />
        <Route path="/director/tech-lab-access" element={<Director><TechLabAssignments /></Director>} />
        <Route path="/director/guardian-support" element={<Director><GuardianStaffDesk /></Director>} />
        <Route path="/lecturer/guardian-support" element={<LecturerR><GuardianStaffDesk /></LecturerR>} />
        <Route path="/admissions/guardian-support" element={<Admissions><GuardianStaffDesk /></Admissions>} />
        <Route path="/director" element={<Director><CentreDirectorDashboard /></Director>} />
        <Route path="/director/admissions" element={<Director><AdmissionsCRM /></Director>} />
        <Route path="/director/course-factory" element={<Director><CourseFactory /></Director>} />
        <Route path="/director/programmes" element={<Director><ProgrammeManagement /></Director>} />
        <Route path="/director/course-content" element={<Director><CourseContentHub /></Director>} />
        <Route path="/director/specifications" element={<Director><CourseSpecifications /></Director>} />
        <Route path="/director/syllabuses" element={<Director><CentreSyllabusPlanner /></Director>} />
        <Route path="/director/assessment-management" element={<Director><AssessmentManager /></Director>} />
        <Route path="/director/assessment-appeals" element={<Director><AssessmentAppealManagement /></Director>} />
        <Route path="/director/beauty-accreditation" element={<Director><BeautyAccreditationDashboard /></Director>} />
        <Route path="/director/ielts" element={<Director><IELTSAcademy /></Director>} />
        <Route path="/director/staff" element={<Director><StaffManagement /></Director>} />
        <Route path="/director/franchise" element={<RoleGuard allowed={['centre_director']}><FranchiseControlCentre /></RoleGuard>} />
        <Route path="/director/staff-access" element={<Director><StaffAccessManager /></Director>} />
        <Route path="/director/students" element={<Director><StudentManagement /></Director>} />
        <Route path="/director/employers" element={<Director><EmployerPartnershipsPage /></Director>} />
        <Route path="/director/public-vacancies" element={<Director><PublicVacancyReview /></Director>} />
        <Route path="/director/quality" element={<Director><QADashboard /></Director>} />
        <Route path="/director/compliance" element={<Director><CentreComplianceReadiness /></Director>} />
        <Route path="/director/allocations" element={<Director><AdmissionsReviewDesk /></Director>} />
        <Route path="/director/finance" element={<Director><FinanceDashboard /></Director>} />
        <Route path="/director/agents" element={<Director><DirectorAgentAllocationOverview /></Director>} />
        <Route path="/director/knowledge" element={<Director><KnowledgeLibrary /></Director>} />
        <Route path="/director/education-intelligence" element={<Director><EducationIntelligence /></Director>} />
        <Route path="/director/readiness" element={<Director><ProductionReadiness /></Director>} />
        <Route path="/director/opportunity-fund" element={<Director><OpportunityFundDashboard /></Director>} />
        <Route path="/director/application-support" element={<Director><SupportDesk /></Director>} />
        <Route path="/director/global-partners" element={<Director><GlobalEducationPartners /></Director>} />
        <Route path="/director/education-partnerships" element={<Director><EducationPartnershipReadiness /></Director>} />
        <Route path="/director/workforce-projects" element={<Director><WorkforceProjectsPage /></Director>} />
        <Route path="/director/residential-planner" element={<Director><ResidentialPlanner /></Director>} />
        <Route path="/director/schedule" element={<Director><ScheduleManager /></Director>} />
        <Route path="/director/tuition-progress" element={<RoleGuard allowed={['centre_director']}><DirectorTuitionProgress /></RoleGuard>} />
        <Route path="/director/tuition-academy" element={<RoleGuard allowed={['centre_director','superadmin']}><TuitionAcademy /></RoleGuard>} />
        <Route path="/director/branding" element={<Director><TenantBranding /></Director>} />
        <Route path="/director/page-builder" element={<Director><TenantPageBuilder /></Director>} />
        <Route path="/director/domains" element={<Director><TenantDomainSettings /></Director>} />
        <Route path="/director/reports" element={<Director><RoleAnalyticsDashboard /></Director>} />
        <Route path="/director/settings" element={<Director><SettingsPage /></Director>} />
        <Route path="/director/dashboard" element={<Director><TenantAdminDashboard /></Director>} />

        {/* ========== ADMISSIONS ========== */}
        <Route path="/office" element={<Office><OfficeStaffDashboard /></Office>} />
        <Route path="/office/recruitment-evidence" element={<RoleGuard allowed={['hr_officer','centre_director']}><RecruitmentVerification><RecruitmentEvidence /></RecruitmentVerification></RoleGuard>} />
        <Route path="/office/recruitment" element={<RoleGuard allowed={['hr_officer','centre_director']}><RecruitmentVerification><RecruitmentQueue /></RecruitmentVerification></RoleGuard>} />
        <Route path="/office/compliance-preparation" element={<Office><OfficeCompliancePreparation /></Office>} />
        <Route path="/admissions" element={<Admissions><AdmissionsCRM /></Admissions>} />
        <Route path="/admissions/applications" element={<Admissions><AdmissionsCRM /></Admissions>} />
        <Route path="/admissions/employers" element={<Admissions><EmployerPartnershipsPage /></Admissions>} />
        <Route path="/admissions/documents" element={<Admissions><AdmissionsReviewDesk /></Admissions>} />
        <Route path="/admissions/eligibility" element={<Admissions><AdmissionsReviewDesk /></Admissions>} />
        <Route path="/admissions/application-support" element={<Admissions><SupportDesk /></Admissions>} />
        <Route path="/admissions/global-partners" element={<Admissions><GlobalEducationPartners /></Admissions>} />
        <Route path="/admissions/education-partnerships" element={<Admissions><EducationPartnershipReadiness /></Admissions>} />
        <Route path="/admissions/workforce-projects" element={<Admissions><WorkforceProjectsPage /></Admissions>} />
        <Route path="/admissions/offers" element={<Admissions><AdmissionsReviewDesk /></Admissions>} />
        <Route path="/admissions/allocations" element={<Admissions><AdmissionsReviewDesk /></Admissions>} />
        <Route path="/admissions/counselling" element={<Admissions><MessagingInbox /></Admissions>} />
        <Route path="/admissions/reports" element={<Admissions><RoleAnalyticsDashboard /></Admissions>} />

        {/* ========== LECTURER ========== */}
        <Route path="/lecturer/managed-labs" element={<LecturerR><LMSVirtualLabs /></LecturerR>} />
        <Route path="/lecturer" element={<LecturerR><LecturerDashboard /></LecturerR>} />
        <Route path="/lecturer/teaching" element={<LecturerR><LecturerTeaching /></LecturerR>} />
        <Route path="/lecturer/delivery-readiness" element={<LecturerR><LecturerDeliveryReadiness /></LecturerR>} />
        <Route path="/lecturer/learning-plans" element={<LecturerR><LearningPlans teacher /></LecturerR>} />
        <Route path="/lecturer/tuition-academy" element={<LecturerR><TuitionAcademy /></LecturerR>} />
        <Route path="/lecturer/assessments" element={<LecturerR><LecturerAssessmentBriefs /></LecturerR>} />
        <Route path="/lecturer/ielts" element={<LecturerR><IELTSAcademy /></LecturerR>} />
        <Route path="/lecturer/classroom" element={<LecturerR><LiveClassroom /></LecturerR>} />
        <Route path="/lecturer/class-scheduler" element={<LecturerR><LiveClassScheduler /></LecturerR>} />
        <Route path="/lecturer/class-release" element={<RoleGuard allowed={['lecturer']}><ClassReleaseManager /></RoleGuard>} />
        <Route path="/programme/class-release" element={<Programme><ClassReleaseManager /></Programme>} />
        <Route path="/director/class-release" element={<Director><ClassReleaseManager /></Director>} />
        <Route path="/lecturer/lesson-archive" element={<LecturerR><LessonArchive /></LecturerR>} />
        <Route path="/lecturer/materials" element={<LecturerR><ModuleMaterials /></LecturerR>} />
        <Route path="/lecturer/course-content" element={<LecturerR><CourseContentHub /></LecturerR>} />
        <Route path="/lecturer/whiteboards" element={<LecturerR><WhiteboardStudio /></LecturerR>} />
        <Route path="/director/classroom-devices" element={<RoleGuard allowed={['centre_director']}><ClassroomDevices /></RoleGuard>} />
        <Route path="/classroom/host" element={<RoleGuard allowed={['lecturer','office_admin','secretary','programme_leader','centre_director']}><ClassroomHost /></RoleGuard>} />
        <Route path="/classroom/studio" element={<ClassroomBoardR><ClassroomStudio /></ClassroomBoardR>} />
        <Route path="/classroom/media" element={<RoleGuard allowed={['lecturer','programme_leader','centre_director','superadmin']}><MediaProductionHub /></RoleGuard>} />
        <Route path="/classroom/whiteboard/:boardId" element={<ClassroomBoardR><LiveWhiteboard /></ClassroomBoardR>} />
        <Route path="/classroom/teaching/:sessionId" element={<ClassroomBoardR><TeamsTeachingDesk /></ClassroomBoardR>} />
        <Route path="/classroom/discussion/:sessionId" element={<ClassroomBoardR><LectureDiscussion /></ClassroomBoardR>} />
        <Route path="/lecturer/report-cards" element={<LecturerR><ReportCardGenerator /></LecturerR>} />
        <Route path="/lecturer/marking" element={<LecturerR><LecturerAssessmentBriefs /></LecturerR>} />
        <Route path="/lecturer/attendance" element={<LecturerR><LecturerAttendance /></LecturerR>} />
        <Route path="/lecturer/students" element={<LecturerR><StudentManagement /></LecturerR>} />
        <Route path="/lecturer/timeline" element={<LecturerR><AcademicTimeline /></LecturerR>} />
        <Route path="/lecturer/analytics" element={<LecturerR><RoleAnalyticsDashboard /></LecturerR>} />
        <Route path="/lecturer/messages" element={<LecturerR><MessagingInbox /></LecturerR>} />
        <Route path="/lecturer/labs" element={<LecturerR><LabInstructorPlanner /></LecturerR>} />
        <Route path="/lecturer/quizzes" element={<LecturerR><QuizDashboard /></LecturerR>} />
        <Route path="/lecturer/forums" element={<LecturerR><ForumPage /></LecturerR>} />
        <Route path="/lecturer/gradebook" element={<LecturerR><LecturerAssessmentBriefs /></LecturerR>} />

        {/* ========== ASSESSOR ========== */}
        <Route path="/assessor" element={<AssessorR><IndependentMarkerQueue /></AssessorR>} />
        <Route path="/assessor/queue" element={<AssessorR><IndependentMarkerQueue /></AssessorR>} />
        {/* ========== AWARDING BODY / EQA ========== */}
        <Route path="/eqa" element={<EQAR><AwardingBodyDashboard /></EQAR>} />

        {/* ========== PROGRAMME LEADER ========== */}
        <Route path="/programme/managed-labs" element={<Programme><LMSVirtualLabs /></Programme>} />
        <Route path="/programme" element={<Programme><ProgrammeManagement /></Programme>} />
        <Route path="/programme/beauty-accreditation" element={<Programme><BeautyAccreditationDashboard /></Programme>} />
        <Route path="/programme/knowledge" element={<Programme><KnowledgeLibrary /></Programme>} />
        <Route path="/programme/modules" element={<Programme><ProgrammeManagement /></Programme>} />
        <Route path="/programme/ielts" element={<Programme><IELTSAcademy /></Programme>} />
        <Route path="/programme/lecturers" element={<Programme><StaffManagement /></Programme>} />
        <Route path="/programme/students" element={<Programme><StudentManagement /></Programme>} />
        <Route path="/programme/assessments" element={<Programme><AssessmentManager /></Programme>} />
        <Route path="/programme/appeals" element={<Programme><AssessmentAppealManagement /></Programme>} />
        <Route path="/programme/syllabuses" element={<Programme><CentreSyllabusPlanner /></Programme>} />
        <Route path="/programme/tuition-academy" element={<Programme><TuitionAcademy /></Programme>} />
        <Route path="/programme/course-content" element={<Programme><CourseContentHub /></Programme>} />
        <Route path="/programme/specifications" element={<Programme><CourseSpecifications /></Programme>} />
        <Route path="/programme/schedule" element={<Programme><ScheduleManager /></Programme>} />
        <Route path="/programme/moderation" element={<Programme><QADashboard /></Programme>} />
        <Route path="/programme/analytics" element={<Programme><RoleAnalyticsDashboard /></Programme>} />

        {/* ========== QA ========== */}
        <Route path="/qa" element={<QA><QADashboard /></QA>} />
        <Route path="/qa/moderation" element={<QA><QADashboard /></QA>} />
        <Route path="/qa/assessment-approval" element={<QA><QualityAssessmentApproval /></QA>} />
        <Route path="/qa/sampling" element={<QA><IqaSamplingReadiness /></QA>} />
        <Route path="/qa/plagiarism" element={<QA><QADashboard /></QA>} />
        <Route path="/qa/malpractice" element={<QA><QADashboard /></QA>} />
        <Route path="/qa/appeals" element={<QA><AppealReviewerQueue /></QA>} />
        <Route path="/qa/audit" element={<QA><QADashboard /></QA>} />
        <Route path="/qa/evidence" element={<QA><QADashboard /></QA>} />

        {/* ========== EXAMS ========== */}
        <Route path="/exams" element={<Exams><ExamsDashboard /></Exams>} />
        <Route path="/exams/ielts" element={<Exams><IELTSMockOpsPage /></Exams>} />
        <Route path="/exams/schedule" element={<Exams><ExamsDashboard /></Exams>} />
        <Route path="/exams/session-plans" element={<RoleGuard allowed={['exams_officer']}><ExamSessionOperations /></RoleGuard>} />
        <Route path="/director/exam-plans" element={<RoleGuard allowed={['centre_director']}><ExamSessionOperations /></RoleGuard>} />
        <Route path="/exams/candidate-seating" element={<RoleGuard allowed={['exams_officer']}><ExamCandidateRoster /></RoleGuard>} />
        <Route path="/director/exam-rosters" element={<RoleGuard allowed={['centre_director']}><ExamCandidateRoster /></RoleGuard>} />
        <Route path="/exams/rooms" element={<Exams><ExamsDashboard /></Exams>} />
        <Route path="/exams/seating" element={<Exams><ExamsDashboard /></Exams>} />
        <Route path="/exams/entry" element={<Exams><ExamsDashboard /></Exams>} />
        <Route path="/exams/incidents" element={<Exams><ExamsDashboard /></Exams>} />
        <Route path="/exams/results" element={<Exams><ExamsDashboard /></Exams>} />

        {/* ========== FINANCE ========== */}
        <Route path="/finance" element={<Finance><FinanceDashboard /></Finance>} />
        <Route path="/finance/funding" element={<Finance><SponsorFundingDesk /></Finance>} />
        <Route path="/director/funding" element={<Director><SponsorFundingDesk /></Director>} />
        <Route path="/finance/invoices" element={<Finance><FinanceDashboard /></Finance>} />
        <Route path="/finance/payments" element={<Finance><PaymentOperations /></Finance>} />
        <Route path="/finance/instalments" element={<Finance><FinanceDashboard /></Finance>} />
        <Route path="/finance/commissions" element={<Finance><FinanceDashboard /></Finance>} />
        <Route path="/finance/scholarships" element={<Finance><OpportunityFundDashboard /></Finance>} />
        <Route path="/finance/reports" element={<Finance><RoleAnalyticsDashboard /></Finance>} />

        {/* ========== MARKETING ========== */}
        <Route path="/marketing" element={<Marketing><MarketingDashboard /></Marketing>} />
        <Route path="/marketing/campaigns" element={<Marketing><MarketingDashboard /></Marketing>} />
        <Route path="/marketing/leads" element={<Marketing><MarketingLeadInsights /></Marketing>} />
        <Route path="/marketing/webinars" element={<Marketing><MarketingDashboard /></Marketing>} />
        <Route path="/marketing/analytics" element={<Marketing><RoleAnalyticsDashboard /></Marketing>} />
        <Route path="/marketing/email-campaigns" element={<Marketing><EmailCampaigns /></Marketing>} />

        {/* ========== AGENT ========== */}
        <Route path="/agent" element={<AgentR><AgentDashboard /></AgentR>} />
        <Route path="/agent/leads" element={<AgentR><AgentDashboard /></AgentR>} />
        <Route path="/agent/network" element={<AgentR><AgentNetworkWorkspace /></AgentR>} />
        <Route path="/agent/referrals" element={<AgentR><AgentNetworkWorkspace /></AgentR>} />
        <Route path="/agent/financials" element={<AgentR><AgentNetworkWorkspace /></AgentR>} />
        <Route path="/admissions/agent-referrals" element={<Admissions><AgentNetworkWorkspace /></Admissions>} />
        <Route path="/director/agent-referrals" element={<Director><AgentNetworkWorkspace /></Director>} />
        <Route path="/director/agent-governance" element={<Director><AgentGovernanceWorkspace /></Director>} />
        <Route path="/finance/agent-referrals" element={<Finance><AgentGovernanceWorkspace /></Finance>} />
        <Route path="/agent/subagents" element={<AgentR><AgentGovernanceWorkspace /></AgentR>} />
        <Route path="/agent/statement" element={<AgentR><AgentCommissionStatement /></AgentR>} />
        <Route path="/director/agent-commission-review" element={<Director><AgentCommissionStatement /></Director>} />
        <Route path="/finance/agent-statements" element={<Finance><AgentCommissionStatement /></Finance>} />
        <Route path="/agent/applications" element={<AgentR><AgentDashboard /></AgentR>} />
        <Route path="/agent/commissions" element={<AgentR><AgentNetworkWorkspace /></AgentR>} />
        <Route path="/agent/onboarding" element={<AgentR><AgentNetworkWorkspace /></AgentR>} />
        <Route path="/agent/resources" element={<AgentR><AgentResources /></AgentR>} />
        <Route path="/agent/messages" element={<AgentR><MessagingInbox /></AgentR>} />

        {/* ========== STUDENT ========== */}
        <Route path="/student/managed-labs" element={<StudentR><TechLabAccessGate><LMSVirtualLabs /></TechLabAccessGate></StudentR>} />
        <Route path="/student" element={<StudentR><StudentDashboard /></StudentR>} />
        <Route path="/student/downloads" element={<StudentR><LearningDownloads /></StudentR>} />
        <Route path="/student/lessons" element={<StudentR><LessonWorkspace /></StudentR>} />
        <Route path="/lecturer/lessons" element={<LecturerR><LessonBuilder /></LecturerR>} />
        <Route path="/student/module" element={<StudentR><ModuleOverview /></StudentR>} />
        <Route path="/lecturer/module" element={<LecturerR><ModuleOverview teacher /></LecturerR>} />
        <Route path="/student/study-tools" element={<RoleGuard allowed={['student']}><StudentStudyTools /></RoleGuard>} />
        <Route path="/student/trading-lab" element={<RoleGuard allowed={['student']}><StudentTradingLab /></RoleGuard>} />
        <Route path="/student/quantity-surveying-lab" element={<RoleGuard allowed={['student']}><StudentQSLab /></RoleGuard>} />
        <Route path="/student/stemcoach" element={<StudentR><STEMCoachAccess /></StudentR>} />
        <Route path="/student/courses" element={<StudentR><StudentCourses /></StudentR>} />
        <Route path="/student/applications" element={<StudentR><StudentApplications /></StudentR>} />
        <Route path="/student/ielts" element={<StudentR><IELTSAcademy /></StudentR>} />
        <Route path="/student/classroom" element={<StudentR><LiveClassroom /></StudentR>} />
        <Route path="/student/microsoft" element={<StudentR><MicrosoftAccountCentre /></StudentR>} />
        <Route path="/student/lesson-archive" element={<StudentR><LessonArchive /></StudentR>} />
        <Route path="/student/materials" element={<StudentR><ModuleMaterials /></StudentR>} />
        <Route path="/student/family-sharing" element={<StudentR><FamilySharing /></StudentR>} />
        <Route path="/student/learning-plan" element={<StudentR><LearningPlans /></StudentR>} />
        <Route path="/student/assignments" element={<StudentR><StudentCoursework /></StudentR>} />
        <Route path="/student/grades" element={<StudentR><StudentReleasedResults /></StudentR>} />
        <Route path="/student/appeals" element={<StudentR><StudentAssessmentAppeals /></StudentR>} />
        <Route path="/student/attendance" element={<StudentR><AttendanceDashboard /></StudentR>} />
        <Route path="/student/library" element={<StudentR><StudentLibrary /></StudentR>} />
        <Route path="/student/finance" element={<StudentR><StudentFees /></StudentR>} />
        <Route path="/student/global-progression" element={<StudentR><GlobalProgression /></StudentR>} />
        <Route path="/student/international-applications" element={<StudentR><GlobalProgression /></StudentR>} />
        <Route path="/student/knowledge" element={<StudentR><KnowledgeLibrary student /></StudentR>} />
        <Route path="/student/progression" element={<StudentR><ProgressionDashboard /></StudentR>} />
        <Route path="/student/timeline" element={<StudentR><AcademicTimeline /></StudentR>} />
        <Route path="/student/career" element={<StudentR><StudentCareer /></StudentR>} />
        <Route path="/student/opportunities" element={<StudentR><CareerMarketplace /></StudentR>} />
        <Route path="/student/support" element={<StudentR><MessagingInbox /></StudentR>} />
        <Route path="/student/wellbeing" element={<RoleGuard allowed={['student']}><StudentWellbeing /></RoleGuard>} />
        <Route path="/student/labs" element={<StudentR><TechLabAccessGate><LabLearningHub /></TechLabAccessGate></StudentR>} />
        <Route path="/student/quizzes" element={<StudentR><QuizDashboard /></StudentR>} />
        <Route path="/student/forums" element={<StudentR><ForumPage /></StudentR>} />
        <Route path="/student/gradebook" element={<StudentR><StudentReleasedResults /></StudentR>} />

        {/* ========== PARTNER / EMPLOYER / PARENT ========== */}
        <Route path="/partner" element={<PartnerR><UniversityPartnerPortal /></PartnerR>} />
        <Route path="/partner/referrals" element={<PartnerR><UniversityPartnerPortal /></PartnerR>} />
        <Route path="/partner/applications" element={<PartnerR><UniversityPartnerPortal /></PartnerR>} />
        <Route path="/partner/offers" element={<PartnerR><UniversityPartnerPortal /></PartnerR>} />
        <Route path="/partner/commissions" element={<PartnerR><UniversityPartnerPortal /></PartnerR>} />
        <Route path="/employer" element={<EmployerR><EmployerPortal /></EmployerR>} />
        <Route path="/employer/jobs" element={<EmployerR><EmployerPortal view="jobs" /></EmployerR>} />
        <Route path="/employer/candidates" element={<EmployerR><EmployerPortal view="candidates" /></EmployerR>} />
        <Route path="/employer/internships" element={<EmployerR><EmployerPortal view="internships" /></EmployerR>} />
        <Route path="/parent" element={<ParentR><ParentDashboard /></ParentR>} />
        <Route path="/parent/attendance" element={<ParentR><ParentDashboard /></ParentR>} />
        <Route path="/parent/schedule" element={<ParentR><ParentDashboard /></ParentR>} />
        <Route path="/parent/learning" element={<ParentR><GuardianLearning /></ParentR>} />
        <Route path="/parent/progress" element={<ParentR><ParentDashboard /></ParentR>} />
        <Route path="/parent/messages" element={<ParentR><ParentDashboard /></ParentR>} />

        {/* ========== SHARED / FEATURE ========== */}
        <Route path="/student/placements" element={<StudentR><Placements /></StudentR>} />
        <Route path="/lecturer/placements" element={<LecturerR><Placements /></LecturerR>} />
        <Route path="/director/placements" element={<Director><Placements /></Director>} />
        <Route path="/programme/placements" element={<Programme><Placements /></Programme>} />
        <Route path="/landlord/placements" element={<Landlord><Placements /></Landlord>} />
        <Route path="/case-files" element={<P><CaseFiles /></P>} />
        <Route path="/workspace" element={<P><RoleWorkspace /></P>} />
        <Route path="/onboarding" element={<P><StudentOnboarding /></P>} />
        <Route path="/onboarding/lecturer" element={<LecturerR><LecturerOnboarding /></LecturerR>} />
        <Route path="/residential" element={<P><ResidentialWeeks /></P>} />
        <Route path="/audit" element={<Director><AuditLog /></Director>} />
        <Route path="/my-activity" element={<P><MyActivityLog /></P>} />
        <Route path="/compliance" element={<RoleGuard allowed={['iqa_officer','centre_director','superadmin']}><CentreComplianceReadiness /></RoleGuard>} />
        <Route path="/calendar" element={<P><AcademicCalendar /></P>} />
        <Route path="/lesson-plans" element={<LecturerR><LessonPlanBuilder /></LecturerR>} />
        <Route path="/leave" element={<RoleGuard allowed={['superadmin','centre_director','admissions_admin','lecturer','assessor','programme_leader','iqa_officer','welfare_officer','security_officer','exams_officer','finance_officer','marketing_officer']}><LeaveManagement /></RoleGuard>} />
        <Route path="/health" element={<WelfareR><HealthRecords /></WelfareR>} />
        <Route path="/welfare/support" element={<RoleGuard allowed={['welfare_officer']}><WelfareSupportDesk /></RoleGuard>} />
        <Route path="/transport" element={<RoleGuard allowed={['student','centre_director','superadmin','security_officer']}><TransportTracking /></RoleGuard>} />
        <Route path="/ai-recommendations" element={<Director><AIRecommendations /></Director>} />
        <Route path="/ai-course-builder" element={<LecturerR><AICourseBuilder /></LecturerR>} />
        <Route path="/quizzes" element={<P><QuizDashboard /></P>} />
        <Route path="/forums" element={<P><ForumPage /></P>} />
        <Route path="/gradebook" element={<StudentR><StudentReleasedResults /></StudentR>} />
        <Route path="/predictive-analytics" element={<Director><PredictiveAnalytics /></Director>} />
        <Route path="/documents" element={<RoleGuard allowed={['student','admissions_admin','centre_director','superadmin']}><DocumentManagement /></RoleGuard>} />
        <Route path="/email-campaigns" element={<Marketing><EmailCampaigns /></Marketing>} />
        <Route path="/communications" element={<P><CommunicationsWorkspace /></P>} />
        <Route path="/messaging" element={<P><MessagingInbox /></P>} />
        <Route path="/notifications" element={<P><NotificationCentre /></P>} />
        <Route path="/settings" element={<P><SettingsPage /></P>} />
        <Route path="/schedule" element={<P><ScheduleManager /></P>} />
        <Route path="/timeline" element={<P><AcademicTimeline /></P>} />
        <Route path="/coding" element={<P><CloudCodingSandbox /></P>} />
        <Route path="/labs/tech" element={<LabLearnerR><TechLabStudio /></LabLearnerR>} />
        <Route path="/labs/language" element={<LabLearnerR><LanguageLabStudio /></LabLearnerR>} />
        <Route path="/classroom-screen" element={<LabTeacherR><ClassroomScreenSetup /></LabTeacherR>} />
        <Route path="/labs/teach" element={<LabTeacherR><LabTeachingConsole /></LabTeacherR>} />
        <Route path="/labs/teach/:sessionId" element={<LabTeacherR><LabTeachingConsole /></LabTeacherR>} />

        <Route path="/actions" element={<ProtectedRoute><ActionCentre /></ProtectedRoute>} />
        <Route path="/schools" element={<SchoolHub />} />
    <Route path="/schools/finance" element={<SchoolHub key="finance" slug="finance" />} />
    <Route path="/schools/aviation" element={<SchoolHub key="aviation" slug="aviation" />} />
    <Route path="/schools/hospitality" element={<SchoolHub slug="hospitality" />} />
    <Route path="/schools/travel" element={<SchoolHub key="travel" slug="travel" />} />
    <Route path="/schools/beauty" element={<SchoolHub key="beauty" slug="beauty" />} />
    <Route path="/schools/health" element={<SchoolHub key="health" slug="health" />} />
    <Route path="/schools/business" element={<SchoolHub key="business" slug="business" />} />
    <Route path="/schools/technology" element={<SchoolHub key="technology" slug="technology" />} />
    <Route path="/schools/languages" element={<SchoolHub key="languages" slug="languages" />} />
    <Route path="/schools/tuition" element={<SchoolHub key="tuition" slug="tuition" />} />
    <Route path="/schools/construction" element={<SchoolHub key="construction" slug="construction" />} />
    <Route path="/schools/creative" element={<SchoolHub key="creative" slug="creative" />} />
    <Route path="/schools/markets" element={<SchoolHub key="markets" slug="markets" />} />
    <Route path="/schools/international" element={<Navigate replace to="/international-study" />} />
    <Route path="/schools/aviation/courses" element={<SchoolHub slug="aviation" catalogue />} />
    <Route path="/schools/travel/courses" element={<SchoolHub slug="travel" catalogue />} />
    <Route path="/schools/aviation/labs" element={<SchoolHub key="aviation-practice" slug="aviation" practice />} />
    <Route path="*" element={<NotFound />} />
      </Routes>
      </div>
    </Suspense>
  );
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <RouteIndexing />
          <ScrollToTop />
          <AuthProvider>
            <NativeBridge />
            <AppRoutes />
            <CookieConsent />
            <PWAInstallPrompt />
            <MobileBottomNav />

          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
