"use client";

import { useState, useRef, useEffect } from "react";

interface Message {
  role: "lawyer" | "witness" | "coach";
  content: string;
  danger_level?: "safe" | "caution" | "danger";
  stop_signal?: boolean;
  suggested_followup?: string;
}

interface SimulationChatProps {
  witnessId: string;
  witnessName: string;
  witnessCode: string;
}

export default function SimulationChat({
  witnessId,
  witnessName,
  witnessCode,
}: SimulationChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [simulationId, setSimulationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendQuestion = async () => {
    if (!input.trim() || loading) return;

    const question = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "lawyer", content: question }]);
    setLoading(true);

    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          witness_id: witnessId,
          question,
          simulation_id: simulationId,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setSimulationId(data.simulation_id);
        setMessages((prev) => [
          ...prev,
          {
            role: "witness",
            content: data.witness_answer,
            danger_level: data.danger_level,
            stop_signal: data.stop_signal,
          },
          {
            role: "coach",
            content: data.coaching_note,
            danger_level: data.danger_level,
            stop_signal: data.stop_signal,
            suggested_followup: data.suggested_followup,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "coach", content: `Error: ${data.error}` },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "coach", content: "Network error. Try again." },
      ]);
    }

    setLoading(false);
  };

  const dangerBg = {
    safe: "bg-green-50 border-green-200",
    caution: "bg-yellow-50 border-yellow-200",
    danger: "bg-red-50 border-red-200",
  };

  const dangerIcon = {
    safe: "text-green-600",
    caution: "text-yellow-600",
    danger: "text-red-600",
  };

  return (
    <div className="flex flex-col h-[calc(100vh-12rem)]">
      {/* Header */}
      <div className="bg-gray-900 text-white px-4 py-3 rounded-t-lg">
        <p className="text-sm font-medium">
          Simulation: Cross-examining {witnessCode} — {witnessName}
        </p>
        <p className="text-xs text-gray-400 mt-0.5">
          You are the cross-examining counsel. The AI plays the witness. Coaching notes appear after each answer.
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto bg-white border-x border-gray-200 p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-12">
            <p className="text-lg font-medium">Begin cross-examination</p>
            <p className="text-sm mt-1">
              Type your first question below. The witness will respond based on their affidavit and case documents.
            </p>
          </div>
        )}

        {messages.map((msg, i) => {
          if (msg.role === "lawyer") {
            return (
              <div key={i} className="flex justify-end">
                <div className="bg-blue-600 text-white rounded-lg px-4 py-2 max-w-[75%]">
                  <p className="text-xs font-medium text-blue-200 mb-1">COUNSEL</p>
                  <p className="text-sm">{msg.content}</p>
                </div>
              </div>
            );
          }

          if (msg.role === "witness") {
            return (
              <div key={i} className="flex justify-start">
                <div className="bg-gray-100 rounded-lg px-4 py-2 max-w-[75%]">
                  <p className="text-xs font-medium text-gray-500 mb-1">
                    {witnessCode} — {witnessName}
                  </p>
                  <p className="text-sm text-gray-900">{msg.content}</p>
                </div>
              </div>
            );
          }

          if (msg.role === "coach") {
            const level = msg.danger_level || "safe";
            return (
              <div
                key={i}
                className={`border rounded-lg px-4 py-3 ${dangerBg[level]} max-w-[90%] mx-auto`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-xs font-bold uppercase ${dangerIcon[level]}`}>
                    {level === "safe"
                      ? "SAFE — Good concession"
                      : level === "caution"
                        ? "CAUTION"
                        : "DANGER — Witness improved their case"}
                  </span>
                  {msg.stop_signal && (
                    <span className="text-xs bg-green-600 text-white px-2 py-0.5 rounded font-bold">
                      STOP HERE
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-800">{msg.content}</p>
                {msg.suggested_followup && (
                  <div className="mt-2 pt-2 border-t border-gray-300">
                    <p className="text-xs font-medium text-gray-600">
                      SUGGESTED FOLLOW-UP:
                    </p>
                    <button
                      className="text-sm text-blue-700 hover:text-blue-900 text-left mt-0.5"
                      onClick={() => setInput(msg.suggested_followup || "")}
                    >
                      &quot;{msg.suggested_followup}&quot;
                    </button>
                  </div>
                )}
              </div>
            );
          }
          return null;
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-white border border-gray-200 rounded-b-lg p-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendQuestion()}
            placeholder="Type your question to the witness..."
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={loading}
          />
          <button
            onClick={sendQuestion}
            disabled={loading || !input.trim()}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              "Ask"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
