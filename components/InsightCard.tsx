import React from 'react';
import { TutorInsight } from '../types';

interface InsightCardProps {
  insight: TutorInsight;
  index: number;
}

const InsightCard: React.FC<InsightCardProps> = ({ insight, index }) => {
  return (
    <div className="bg-gray-800 border border-gray-700 rounded-xl p-5 mb-4 shadow-lg animate-fade-in-up transition-all hover:border-indigo-500 hover:shadow-indigo-500/20">
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
          识别到的题目 #{index + 1}
        </span>
        {insight.confidenceScore > 0.8 && (
          <span className="bg-green-900/50 text-green-400 text-xs px-2 py-0.5 rounded-full border border-green-700">
            高置信度
          </span>
        )}
      </div>
      
      <h3 className="text-lg font-semibold text-white mb-3 leading-snug">
        {insight.question}
      </h3>

      <div className="space-y-3">
        <div className="bg-gray-900/50 rounded-lg p-3 border-l-4 border-emerald-500">
          <p className="text-xs text-gray-400 mb-1 font-mono">答案</p>
          <p className="text-emerald-300 font-medium text-md">{insight.answer}</p>
        </div>

        <div className="bg-gray-900/50 rounded-lg p-3 border-l-4 border-blue-500">
          <p className="text-xs text-gray-400 mb-1 font-mono">解析</p>
          <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-line">
            {insight.explanation}
          </p>
        </div>
      </div>
    </div>
  );
};

export default InsightCard;