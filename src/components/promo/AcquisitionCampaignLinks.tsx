import { routes } from '@/lib/schoolPlanner';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  acquisitionChannels,
  acquisitionLandingUrl,
  acquisitionProgrammes,
  campaignContact,
  type AcquisitionMarket,
  type AcquisitionChannel,
  type AcquisitionProgramme,
} from '@/lib/januaryCampaign';

export default function AcquisitionCampaignLinks() {
  const [market, setMarket] = useState<AcquisitionMarket>('pakistan');
  const [channel, setChannel] = useState<AcquisitionChannel>('facebook');
  const [programme, setProgramme] = useState<
    AcquisitionProgramme | undefined
  >();
  const [mode, setMode] = useState<'online' | 'centre' | undefined>();
  const [notice, setNotice] = useState('');
  const [tutor, setTutor] = useState(false);
  const [school, schoolChoice] = useState('');
  const track =
    programme === 'tuition' ? routes.find((r) => r.slug === school) : undefined;
  const path = tutor
    ? '/teach-with-us?channel=' + channel
    : track
      ? `/tuition/${track.slug}?channel=${channel}&mode=${market === 'pakistan' || mode === 'online' ? 'online' : 'centre'}`
      : acquisitionLandingUrl(market, channel, programme, mode);
  const url = 'https://' + campaignContact.website + path;
  const audience =
    market === 'pakistan' || mode === 'online'
      ? 'online across Pakistan'
      : 'at our Jhelum centre';
  const subject =
    track?.name ||
    acquisitionProgrammes.find((p) => p.id === programme)?.title ||
    'tutor-led courses';
  const draft = tutor
    ? 'Teach online across Pakistan or in Jhelum. Tell UniPathway your subjects, qualifications and available hours.'
    : 'Explore ' +
      subject +
      ' ' +
      audience +
      '. Try a sample and ask about fees and available classes.';
  const [urdu, language] = useState(false);
  const localSubject = programme
    ? {
        tuition: 'نویں سے بارہویں جماعت کی ٹیوشن',
        acca: 'اے سی سی اے کی تیاری',
        ielts: 'آئی ایل ٹی ایس کی تیاری',
        technology: 'ٹیکنالوجی اور مصنوعی ذہانت',
      }[programme]
    : 'کورسز';
  const location =
    market === 'pakistan' || mode === 'online'
      ? 'پورے پاکستان میں آن لائن'
      : 'جہلم میں';
  const message = urdu
    ? tutor
      ? 'آن لائن یا جہلم میں پڑھانا چاہتے ہیں؟ اپنا مضمون، قابلیت اور دستیاب اوقات بتائیں۔'
      : location +
        ' ' +
        localSubject +
        ' کے بارے میں جانیں۔ فیس اور کلاس کے اوقات معلوم کریں۔'
    : draft;
  const advert = message + '\n' + url;
  async function copy(full = false) {
    try {
      await navigator.clipboard.writeText(full ? advert : url);
      setNotice(full ? 'Advert copied.' : 'Campaign link copied.');
    } catch {
      setNotice('Copy unavailable. Select and copy the link manually.');
    }
  }
  return (
    <section
      aria-labelledby="acquisition-link-title"
      className="mb-6 min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6"
    >
      <div>
        <h2 id="acquisition-link-title" className="text-lg font-bold">
          {tutor ? 'January tutor campaigns' : 'January student campaigns'}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Prepare separate Pakistan-wide and Jhelum landing links for approved
          advertising. The channel is a declared campaign hint, not verified
          attribution or a conversion measurement.
        </p>
      </div>
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Campaign type"
      >
        {['Students', 'Tutors'].map((name, i) => (
          <Button
            key={name}
            type="button"
            className="min-h-11"
            variant={tutor === !!i ? 'default' : 'outline'}
            aria-pressed={tutor === !!i}
            onClick={() => {
              setTutor(!!i);
              setNotice('');
            }}
          >
            {name}
          </Button>
        ))}
      </div>
      <div onChange={() => setNotice('')} className="grid gap-3 sm:grid-cols-2">
        {!tutor && (
          <label className="text-sm font-medium">
            Audience
            <select
              className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3"
              value={market}
              onChange={(e) => {
                setMarket(e.target.value === 'jhelum' ? 'jhelum' : 'pakistan');
                setMode(undefined);
                setNotice('');
              }}
            >
              <option value="pakistan">Pakistan-wide online</option>
              <option value="jhelum">Jhelum in-class and online</option>
            </select>
          </label>
        )}
        <label className="text-sm font-medium">
          Advertising channel
          <select
            className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 capitalize"
            value={channel}
            onChange={(e) => {
              const chosen = acquisitionChannels.find(
                (c) => c === e.target.value,
              );
              if (chosen) {
                setChannel(chosen);
                setNotice('');
              }
            }}
          >
            {acquisitionChannels.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        {!tutor && (
          <label className="text-sm font-medium">
            Programme
            <select
              className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3"
              value={programme || ''}
              onChange={(e) => {
                schoolChoice('');
                setProgramme(
                  acquisitionProgrammes.find((p) => p.id === e.target.value)
                    ?.id,
                );
                setNotice('');
              }}
            >
              <option value="">All programmes</option>
              {acquisitionProgrammes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {!tutor && programme === 'tuition' && (
          <label className="text-sm font-medium">
            School route
            <select
              className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3"
              value={school}
              onChange={(e) => {
                schoolChoice(e.target.value);
                setNotice('');
              }}
            >
              <option value="">All tuition</option>
              {routes.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!tutor && market === 'jhelum' && (
          <label className="text-sm font-medium">
            Delivery preference
            <select
              className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3"
              value={mode || ''}
              onChange={(e) => {
                setMode(
                  e.target.value === 'centre'
                    ? 'centre'
                    : e.target.value === 'online'
                      ? 'online'
                      : undefined,
                );
                setNotice('');
              }}
            >
              <option value="">Let the visitor choose</option>
              <option value="centre">In class</option>
              <option value="online">Online</option>
            </select>
          </label>
        )}
      </div>
      <label className="block text-sm font-medium">
        Campaign link
        <input
          readOnly
          value={url}
          className="mt-1 block min-h-11 w-full rounded-lg border bg-secondary px-3 text-sm"
          onFocus={(e) => e.currentTarget.select()}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void copy()}>
          Copy campaign link
        </Button>
        <Button variant="outline" asChild>
          <Link to={path}>Preview landing page</Link>
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={urdu}
            onChange={(e) => {
              language(e.target.checked);
              setNotice('');
            }}
          />
          Urdu advert · اردو
        </label>
        <Button type="button" variant="outline" onClick={() => void copy(true)}>
          Copy advert and link
        </Button>
      </div>
      <label className="block text-sm font-medium">
        Suggested advert
        <textarea
          readOnly
          rows={5}
          dir="auto"
          lang={urdu ? 'ur' : 'en'}
          value={advert}
          className="mt-1 block w-full rounded-lg border bg-background p-3"
          onFocus={(e) => e.currentTarget.select()}
        />
      </label>
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        No advertising account, spend, tracking pixel or automatic publishing is
        activated by these links.
      </p>
    </section>
  );
}
