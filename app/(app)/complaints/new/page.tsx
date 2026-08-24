import { ComplaintForm } from "@/components/complaint-form";

export default function NewComplaintPage() {
  return (
    <div className="mx-auto max-w-xl">
      <p className="eyebrow">New entry</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Raise a complaint</h1>
      <p className="mt-1.5 text-sm text-concrete">
        A photo helps the committee send the right person the first time.
      </p>
      <div className="mt-8">
        <ComplaintForm />
      </div>
    </div>
  );
}
