export const metadata = { title: "Terms of Service – Expense Tracker" };

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl p-6 space-y-4 text-sm leading-6">
      <h1 className="text-2xl font-bold">Terms of Service</h1>
      <p>Last updated: December 2026</p>
      <p>By using Expense Tracker you agree to these terms.</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>The service is provided &quot;as is&quot; without warranties of any kind.</li>
        <li>You are responsible for the accuracy of the data you enter.</li>
        <li>This app is a personal finance tool and does not provide financial advice.</li>
        <li>We may update these terms; continued use means you accept the changes.</li>
      </ul>
      <p>Contact: your-email@example.com</p>
    </main>
  );
}

