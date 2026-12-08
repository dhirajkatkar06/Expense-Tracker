import DataProvider from "@/components/DataProvider";
import Nav from "@/components/Nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <Nav />
      <main className="md:pl-60 pb-24 md:pb-8">
        <div className="mx-auto max-w-5xl p-4 md:p-8">{children}</div>
      </main>
    </DataProvider>
  );
}

