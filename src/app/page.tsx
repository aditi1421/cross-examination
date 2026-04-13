"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface Matter {
  id: string;
  name: string;
  description: string;
  case_summary: string | null;
  created_at: string;
}

export default function Home() {
  const [matters, setMatters] = useState<Matter[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchMatters = async () => {
    const res = await fetch("/api/matters");
    const data = await res.json();
    setMatters(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchMatters();
  }, []);

  const createMatter = async () => {
    if (!name.trim()) return;
    const res = await fetch("/api/matters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    const data = await res.json();
    setShowCreate(false);
    setName("");
    setDescription("");
    router.push(`/matters/${data.id}`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900">CrossExam Simulator</h1>
              <p className="text-sm text-gray-500">Cross-examination preparation and witness simulation</p>
            </div>
            <button
              onClick={() => setShowCreate(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
            >
              + New Matter
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {showCreate && (
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Create New Matter</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Matter Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., SBEL v. NHAI — Srinagar Banihal Highway"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onKeyDown={(e) => e.key === "Enter" && createMatter()}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description of the matter..."
                  rows={2}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-2">
                <button onClick={createMatter} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
                  Create
                </button>
                <button onClick={() => setShowCreate(false)} className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-200">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin inline-block w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full" />
          </div>
        ) : matters.length === 0 ? (
          <div className="text-center py-16">
            <h3 className="mt-4 text-lg font-medium text-gray-900">No matters yet</h3>
            <p className="mt-1 text-sm text-gray-500">Create your first matter and upload case documents to get started.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {matters.map((m) => (
              <button
                key={m.id}
                onClick={() => router.push(`/matters/${m.id}`)}
                className="bg-white border border-gray-200 rounded-lg p-5 text-left hover:border-blue-300 hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">{m.name}</h3>
                    {m.description && <p className="text-sm text-gray-500 mt-1">{m.description}</p>}
                    {m.case_summary && <p className="text-sm text-gray-600 mt-2 line-clamp-2">{m.case_summary}</p>}
                  </div>
                  <span className="text-xs text-gray-400">{new Date(m.created_at).toLocaleDateString()}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
