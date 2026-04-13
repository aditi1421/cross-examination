"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import FileUpload from "@/components/FileUpload";
import QuestionCard from "@/components/QuestionCard";

interface Document {
  id: string;
  filename: string;
  doc_type: string;
  page_count: number;
  processed: number;
}

interface Witness {
  id: string;
  name: string;
  designation: string;
  side: string;
  witness_code: string;
  profile_summary: string;
  vulnerabilities_json: string | null;
}

interface Matter {
  id: string;
  name: string;
  description: string;
  case_summary: string | null;
  parties_json: string | null;
  claims_json: string | null;
  key_dates_json: string | null;
  documents: Document[];
  witnesses: Witness[];
}

interface Question {
  id: string;
  paragraph_ref: string;
  question_text: string;
  predicted_answer: string;
  follow_ups_json: string;
  danger_flag: number;
  danger_reason: string | null;
  category: string;
}

export default function MatterPage() {
  const params = useParams();
  const router = useRouter();
  const matterId = params.id as string;

  const [matter, setMatter] = useState<Matter | null>(null);
  const [activeTab, setActiveTab] = useState<"documents" | "witnesses" | "questions">("documents");
  const [selectedWitness, setSelectedWitness] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [processing, setProcessing] = useState(false);
  const [generatingQuestions, setGeneratingQuestions] = useState(false);

  const fetchMatter = useCallback(async () => {
    const res = await fetch(`/api/matters/${matterId}`);
    if (res.ok) {
      const data = await res.json();
      setMatter(data);
    }
  }, [matterId]);

  useEffect(() => {
    fetchMatter();
  }, [fetchMatter]);

  const processCase = async () => {
    setProcessing(true);
    await fetch("/api/process", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matter_id: matterId }),
    });
    await fetchMatter();
    setProcessing(false);
  };

  const generateQuestions = async (witnessId: string) => {
    setGeneratingQuestions(true);
    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ witness_id: witnessId }),
    });
    if (res.ok) {
      const data = await res.json();
      setQuestions(data.questions || []);
    }
    setGeneratingQuestions(false);
  };

  const fetchQuestions = async (witnessId: string) => {
    const res = await fetch(`/api/questions?witness_id=${witnessId}`);
    if (res.ok) {
      const data = await res.json();
      setQuestions(data);
    }
  };

  if (!matter) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const docTypeLabels: Record<string, string> = {
    soc: "Statement of Claim",
    sod: "Statement of Defence",
    rejoinder: "Rejoinder",
    witness_affidavit: "Witness Affidavit",
    deposition: "Deposition",
    expert_report: "Expert Report",
    order: "Tribunal Order",
    agreement: "Agreement",
    document_volume: "Document Volume",
    correspondence: "Correspondence",
  };

  const claims = matter.claims_json ? JSON.parse(matter.claims_json) : [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3 mb-2">
            <button onClick={() => router.push("/")} className="text-gray-400 hover:text-gray-600">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-xl font-bold text-gray-900">{matter.name}</h1>
          </div>
          {matter.case_summary && (
            <p className="text-sm text-gray-600 ml-8">{matter.case_summary}</p>
          )}

          {/* Claims summary */}
          {claims.length > 0 && (
            <div className="ml-8 mt-3 flex flex-wrap gap-2">
              {claims.map((c: { number: number; description: string; total: string }) => (
                <span key={c.number} className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
                  Claim {c.number}: {c.description} ({c.total})
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex gap-6 border-b-0">
            {(["documents", "witnesses", "questions"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {tab === "documents" && ` (${matter.documents.length})`}
                {tab === "witnesses" && ` (${matter.witnesses.length})`}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6">
        {/* Documents Tab */}
        {activeTab === "documents" && (
          <div className="space-y-6">
            <FileUpload matterId={matterId} onUploadComplete={fetchMatter} />

            {matter.documents.length > 0 && (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">Uploaded Documents</h3>
                  <button
                    onClick={processCase}
                    disabled={processing}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                  >
                    {processing ? "Processing..." : "Process Case with AI"}
                  </button>
                </div>

                <div className="grid gap-2">
                  {matter.documents.map((doc) => (
                    <div key={doc.id} className="bg-white border border-gray-200 rounded-lg px-4 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                        </svg>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{doc.filename}</p>
                          <p className="text-xs text-gray-500">{doc.page_count} pages</p>
                        </div>
                      </div>
                      <span className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded font-medium">
                        {docTypeLabels[doc.doc_type] || doc.doc_type}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Witnesses Tab */}
        {activeTab === "witnesses" && (
          <div className="space-y-4">
            {matter.witnesses.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500">No witnesses detected yet. Upload witness affidavits and process the case.</p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {matter.witnesses.map((w) => (
                  <div key={w.id} className="bg-white border border-gray-200 rounded-lg p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-gray-900">{w.name}</h3>
                        <p className="text-sm text-gray-500">
                          {w.witness_code} {w.designation ? `— ${w.designation}` : ""}
                        </p>
                      </div>
                      <span
                        className={`text-xs px-2 py-1 rounded font-medium ${
                          w.side === "claimant"
                            ? "bg-orange-100 text-orange-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {w.side}
                      </span>
                    </div>

                    {w.profile_summary && (
                      <p className="text-sm text-gray-600 mb-3">{w.profile_summary}</p>
                    )}

                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setSelectedWitness(w.id);
                          setActiveTab("questions");
                          fetchQuestions(w.id);
                        }}
                        className="text-sm bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-200"
                      >
                        View Questions
                      </button>
                      <button
                        onClick={() => generateQuestions(w.id)}
                        disabled={generatingQuestions}
                        className="text-sm bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                      >
                        {generatingQuestions ? "Generating..." : "Generate Questions"}
                      </button>
                      <button
                        onClick={() => router.push(`/matters/${matterId}/simulate?witness=${w.id}&name=${encodeURIComponent(w.name)}&code=${encodeURIComponent(w.witness_code || "")}`)}
                        className="text-sm bg-green-600 text-white px-3 py-1.5 rounded-lg hover:bg-green-700"
                      >
                        Simulate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Questions Tab */}
        {activeTab === "questions" && (
          <div className="space-y-4">
            {!selectedWitness ? (
              <div className="text-center py-12">
                <p className="text-gray-500">Select a witness from the Witnesses tab to view questions.</p>
              </div>
            ) : questions.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500">No questions generated yet. Go to Witnesses tab and click Generate Questions.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">
                    {questions.length} Cross-Examination Questions
                  </h3>
                  <div className="flex gap-2 text-xs">
                    <span className="bg-green-100 text-green-800 px-2 py-1 rounded">
                      {questions.filter((q) => !q.danger_flag).length} safe
                    </span>
                    <span className="bg-red-100 text-red-800 px-2 py-1 rounded">
                      {questions.filter((q) => q.danger_flag).length} danger
                    </span>
                  </div>
                </div>
                <div className="space-y-3">
                  {questions.map((q) => (
                    <QuestionCard key={q.id} question={q} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
