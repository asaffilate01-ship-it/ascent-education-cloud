import {Link} from 'react-router-dom';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import {Button} from '@/components/ui/button';
import QuantitySurveyingCatalogue,{QSPracticeCalculator} from '@/components/construction/QuantitySurveyingCatalogue';
export default function QuantitySurveying(){
 return <div className="public-site min-h-dvh bg-background"><Seo title="Quantity Surveying & Construction Courses in Pakistan | UniPathway" description="Explore independent quantity surveying, BOQ, estimating, construction contracts, digital measurement and retrofit cost management course outlines. Register interest in Pakistan." canonical="/quantity-surveying"/><PublicNav/>
 <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-8 sm:py-12"><QuantitySurveyingCatalogue standalone/><QSPracticeCalculator/><section className="rounded-2xl border p-5"><h2 className="text-xl font-bold">Learning for construction employers</h2><p className="mt-2 text-sm text-muted-foreground">Discuss cohort training, assessment evidence, construction technology and workforce development. Individual and employer arrangements require written confirmation.</p><div className="mt-4 flex flex-wrap gap-2"><Button asChild><Link to="/workforce-development">Plan workforce training</Link></Button><Button variant="outline" asChild><Link to="/tech-academy">Explore technology courses</Link></Button><Button variant="outline" asChild><Link to="/careers">Careers and placements</Link></Button></div></section></main><PublicFooter/></div>;
}
