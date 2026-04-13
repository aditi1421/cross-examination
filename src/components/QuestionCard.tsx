"use client";

import { useState } from "react";

interface FollowUp {
  question: string;
  predicted_answer: string;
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

export default function QuestionCard({ question }: { question: Question }) {
  const [expanded, setExpanded] = useState(false);
  const followUps: FollowUp[] = JSON.parse(question.follow_ups_json || "[]");

  const categoryColors: Record<string, string> = {
    credibility: "bg-purple-100 text-purple-800",
    contradiction: "bg-red-100 text-red-800",
    concession: "bg-green-100 text-green-800",
    foundation: "bg-blue-100 text-blue-800",
    impeachment: "bg-orange-100 text-orange-800",
  };

  return (
    <div
      className={`border rounded-lg p-4 transition-all ${
        question.danger_flag ? "border-red-300 bg-red-50/30" : "border-gray-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
              {question.paragraph_ref}
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded font-medium ${
                categoryColors[question.category] || "bg-gray-100 text-gray-800"
              }`}
            >
              {question.category}
            </span>
            {question.danger_flag ? (
              <span className="text-xs px-2 py-0.5 rounded bg-red-100 text-red-800 font-medium">
                DANGER
              </span>
            ) : null}
          </div>
          <p className="font-medium text-gray-900">{question.question_text}</p>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-gray-400 hover:text-gray-600 shrink-0 mt-1"
        >
          <svg
            className={`w-5 h-5 transition-transform ${expanded ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4">
          {/* Predicted Answer */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-xs font-semibold text-amber-700 mb-1">
              PREDICTED ANSWER
            </p>
            <p className="text-sm text-amber-900">{question.predicted_answer}</p>
          </div>

          {/* Danger Warning */}
          {question.danger_flag && question.danger_reason && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-red-700 mb-1">
                WARNING
              </p>
              <p className="text-sm text-red-800">{question.danger_reason}</p>
            </div>
          )}

          {/* Follow-ups */}
          {followUps.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-gray-500">FOLLOW-UP CHAIN</p>
              {followUps.map((fu, i) => (
                <div key={i} className="ml-4 border-l-2 border-blue-300 pl-3">
                  <p className="text-sm font-medium text-blue-900">
                    Follow-up {i + 1}: {fu.question}
                  </p>
                  <div className="bg-blue-50 rounded p-2 mt-1">
                    <p className="text-xs text-blue-800">
                      Predicted: {fu.predicted_answer}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
