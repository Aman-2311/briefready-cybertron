const steps = [
  ["Requirements", "Check the original message beside the audit. Select a requirement to inspect its evidence or correct it."],
  ["Clarify", "Edit unanswered questions, share a set and record the client’s reply against the matching set."],
  ["Changes", "Confirm a comparison baseline, analyze follow-ups and review proposals. Record client approval with evidence to create a new version."],
  ["Brief", "Edit deliverables, exclusions and notes. Copy the brief or export PDF and Markdown files."],
];

export function SpotlightTour() {
  return (
    <details className="rounded-card bg-surface p-5">
      <summary className="cursor-pointer font-semibold text-ink">Workspace guide</summary>
      <p className="mt-3">Start in Workbench or reopen a saved project in Projects. Switch tabs at any time.</p>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        {steps.map(([title, text]) => <li key={title}><strong>{title}</strong> · {text}</li>)}
      </ol>
      <p className="mt-3">Use Import &amp; Export for document previews and unencrypted project backups.</p>
    </details>
  );
}
