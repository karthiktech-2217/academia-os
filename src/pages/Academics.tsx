import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../components/ui';
import Transcript from './Transcript';
import AcademicSubjects from './AcademicSubjects';
export default function Academics() {
  const [params] = useSearchParams();
  const subjects = params.get('tab') === 'subjects';
  return <div>
    <PageHeader title="My Academics" subtitle="Your year-wise results and current academic subjects." />
    <nav aria-label="Academic views" className="mb-4 flex flex-wrap gap-2">
      <Link to="/academics" className={subjects ? 'btn-ghost' : 'btn'} aria-current={!subjects ? 'page' : undefined}>Year records</Link>
      <Link to="/academics?tab=subjects" className={subjects ? 'btn' : 'btn-ghost'} aria-current={subjects ? 'page' : undefined}>Current subjects</Link>
    </nav>
    {subjects ? <AcademicSubjects /> : <Transcript />}
  </div>;
}
