export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Vos documents</h1>
      <div className="mt-8 rounded-lg border border-dashed border-line p-10 text-center">
        <p className="font-medium">Aucun document pour le moment</p>
        <p className="mt-1 text-sm text-muted">
          L&apos;import de PDF arrive au jour 2.
        </p>
      </div>
    </main>
  );
}
