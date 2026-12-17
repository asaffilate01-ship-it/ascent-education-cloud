import { useState } from 'react';
export default function FamilyConversation({
  lessons,
  feedback,
}: {
  lessons: number | null;
  feedback: number | null;
}) {
  const [urdu, choose] = useState(false);
  if (lessons === null && feedback === null) return null;
  return (
    <details className="rounded-xl border bg-card p-4">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">
        Family check-in · گھر پر گفتگو
      </summary>
      <button
        className="mb-3 min-h-11 rounded-lg border px-4 font-semibold"
        onClick={() => choose(!urdu)}
      >
        {urdu ? 'English' : 'اردو'}
      </button>
      <div
        dir={urdu ? 'rtl' : 'ltr'}
        lang={urdu ? 'ur' : 'en'}
        className="space-y-3 leading-loose"
      >
        {lessons !== null && (
          <p>
            {urdu
              ? 'اس ہفتے کے شیڈول میں درج کلاسیں'
              : 'Class entries in this week’s shared schedule'}{' '}
            · {lessons}
          </p>
        )}
        {feedback !== null && (
          <p>
            {urdu ? 'اس ہفتے جاری کردہ نتائج' : 'Results released this week'} ·{' '}
            {feedback}
          </p>
        )}
        <p>
          {urdu
            ? 'بچے سے پوچھیں کہ اس ہفتے کون سا موضوع مشکل لگا۔ ایک سوال ساتھ حل کریں اور استاد کے لیے ایک سوال لکھیں۔'
            : 'Ask which topic was difficult this week. Work through one example together and write down one question for the tutor.'}
        </p>
      </div>
    </details>
  );
}
