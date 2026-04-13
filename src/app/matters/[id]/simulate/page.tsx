"use client";

import { useParams, useSearchParams, useRouter } from "next/navigation";
import SimulationChat from "@/components/SimulationChat";
import { Suspense } from "react";

function SimulateContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const matterId = params.id as string;
  const witnessId = searchParams.get("witness") || "";
  const witnessName = searchParams.get("name") || "Unknown Witness";
  const witnessCode = searchParams.get("code") || "";

  if (!witnessId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">No witness selected. Go back and select a witness.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push(`/matters/${matterId}`)}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h1 className="text-lg font-bold text-gray-900">Witness Simulation</h1>
              <p className="text-xs text-gray-500">
                {witnessCode} — {witnessName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded font-medium">
              MOCK MODE — No API calls
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-4">
        <SimulationChat
          witnessId={witnessId}
          witnessName={witnessName}
          witnessCode={witnessCode}
        />
      </main>
    </div>
  );
}

export default function SimulatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full" />
        </div>
      }
    >
      <SimulateContent />
    </Suspense>
  );
}
