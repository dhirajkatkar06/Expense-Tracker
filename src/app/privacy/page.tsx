export const metadata = { title: "Privacy Policy – Expense Tracker" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl p-6 space-y-4 text-sm leading-6">
      <h1 className="text-2xl font-bold">Privacy Policy</h1>
      <p>Last updated: December 2026</p>
      <p>
        Expense Tracker (&quot;we&quot;) helps you record your income and expenses. This policy explains what data we collect and how we use it.
      </p>
      <h2 className="text-lg font-semibold">Data we collect</h2>
      <ul className="list-disc pl-5">
        <li>Your Google account name and email address, used to sign you in.</li>
        <li>The transactions, categories, accounts and budgets you enter.</li>
      </ul>
      <h2 className="text-lg font-semibold">Google user data</h2>
      <p>
        We request the <code>drive.file</code> permission only to create and update a spreadsheet in your Google Drive that contains your own
        expense data. We can only access files this app created. We do not read any other files, and we never sell or share your Google data.
        Our use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.
      </p>
      <h2 className="text-lg font-semibold">Storage & security</h2>
      <p>
        Data is stored in a secured database with row-level security so that only you can access your records. Google access tokens are stored
        server-side and are never exposed to the browser.
      </p>
      <h2 className="text-lg font-semibold">Deleting your data</h2>
      <p>
        You can delete transactions at any time in the app. To delete your account and all data, contact us. You can revoke Google access any time at
        myaccount.google.com/permissions.
      </p>
      <h2 className="text-lg font-semibold">Contact</h2>
      <p>Email: your-email@example.com</p>
    </main>
  );
}

