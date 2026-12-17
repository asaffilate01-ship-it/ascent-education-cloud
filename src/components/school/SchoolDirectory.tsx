import { acquisitionChannels } from '@/lib/januaryCampaign';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { routes } from '@/lib/schoolPlanner';
export default function SchoolDirectory() {
  const [params] = useSearchParams();
  const query = new URLSearchParams();
  const channel = acquisitionChannels.find((c) => c === params.get('channel'));
  if (channel) query.set('channel', channel);
  const mode = params.get('mode');
  if (mode === 'online' || mode === 'centre') query.set('mode', mode);
  return (
    <section
      id="school-options"
      className="mx-auto max-w-7xl scroll-mt-28 px-5 py-10 sm:px-8"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-label text-muted-foreground">
            School tuition · Classes 9–12
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            Choose your starting point
          </h2>
        </div>
        <Link
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          to="/prospectus"
        >
          All programme guides
        </Link>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['School year', 0, 4],
          ['Pakistan boards', 4, 8],
          ['International', 8, 13],
          ['Exam support', 13, 15],
        ].map(([title, a, b]) => (
          <div key={title} className="border-t-2 border-primary pt-4">
            <h3 className="mb-2 font-semibold">{title}</h3>
            {routes.slice(+a, +b).map((r) => (
              <Link
                key={r.slug}
                to={{
                  pathname: '/tuition/' + r.slug,
                  search: query.toString(),
                }}
                className="group flex min-h-12 items-center justify-between gap-2 border-b py-2 text-sm hover:text-primary hover:underline"
              >
                {r.name}
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
