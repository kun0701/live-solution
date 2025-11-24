import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AppStatus, TutorInsight } from './types';
import { analyzeScreenContent } from './services/geminiService';
import VideoPreview from './components/VideoPreview';
import InsightCard from './components/InsightCard';

// Icons
const StopIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect></svg>
);
const MonitorIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
);
const SparklesIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path></svg>
);

// Helper to normalize text for comparison (removes punctuation and whitespace)
// This helps deduplicate questions even if OCR varies slightly between frames
const normalizeText = (text: string) => text.replace(/[^\w\u4e00-\u9fa5]/g, '').toLowerCase();

export default function App() {
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [insights, setInsights] = useState<TutorInsight[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastProcessedHash, setLastProcessedHash] = useState<string>(''); 
  
  // Track all questions seen in this session to prevent duplicates even after scrolling
  const seenQuestionsRef = useRef<Set<string>>(new Set());
  
  // Use a ref to track processing state inside the interval callback
  const processingRef = useRef(false);

  useEffect(() => {
    processingRef.current = isProcessing;
  }, [isProcessing]);

  const startScreenShare = async () => {
    try {
      setStatus(AppStatus.SELECTING_SCREEN);
      const mediaStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: "window",
        },
        audio: false,
      });

      setStream(mediaStream);
      setStatus(AppStatus.ACTIVE);

      mediaStream.getVideoTracks()[0].onended = () => {
        stopScreenShare();
      };

    } catch (err) {
      console.error("Error sharing screen:", err);
      setStatus(AppStatus.ERROR);
    }
  };

  const stopScreenShare = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    setStream(null);
    setStatus(AppStatus.IDLE);
    setIsProcessing(false);
  }, [stream]);

  const handleClearHistory = () => {
    setInsights([]);
    seenQuestionsRef.current.clear();
    setLastProcessedHash('');
  };

  const handleFrameCapture = useCallback(async (base64Image: string) => {
    if (processingRef.current) return;

    // Visual hash check to detect screen changes
    const midIndex = Math.floor(base64Image.length / 2);
    const currentHash = base64Image.substring(0, 50) + 
                        base64Image.substring(midIndex, midIndex + 50) + 
                        base64Image.substring(base64Image.length - 50);
                        
    if (currentHash === lastProcessedHash) {
      return; 
    }

    setIsProcessing(true);

    try {
      const result = await analyzeScreenContent(base64Image);
      
      if (result.insights && result.insights.length > 0) {
        setLastProcessedHash(currentHash);
        
        setInsights(prev => {
          const newUniqueInsights: TutorInsight[] = [];
          
          for (const insight of result.insights) {
            const normalizedQ = normalizeText(insight.question);
            
            // Strictly check if we have EVER seen this question content before
            if (!seenQuestionsRef.current.has(normalizedQ)) {
               seenQuestionsRef.current.add(normalizedQ);
               newUniqueInsights.push(insight);
            }
          }

          if (newUniqueInsights.length === 0) return prev;
          
          return [...newUniqueInsights, ...prev].slice(0, 50);
        });
      }
    } catch (error) {
      console.error("Analysis failed", error);
    } finally {
      setIsProcessing(false);
    }
  }, [lastProcessedHash]);

  return (
    <div className="flex h-screen w-full bg-gray-950 text-gray-100 font-sans">
      
      {/* Left Sidebar: Controls & Preview */}
      <div className="w-1/3 min-w-[320px] max-w-[450px] border-r border-gray-800 flex flex-col bg-gray-900/50 backdrop-blur-xl">
        <div className="p-6 border-b border-gray-800">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-indigo-600 rounded-lg">
               <MonitorIcon />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">智能屏幕辅导 AI</h1>
          </div>
          <p className="text-sm text-gray-400">
            分享包含题目的窗口。我会在你滚动时自动解决它们。
          </p>
        </div>

        <div className="p-6 flex flex-col gap-6">
          {/* Status Indicator */}
          <div className="flex items-center justify-between bg-gray-800/50 p-4 rounded-xl border border-gray-700/50">
            <span className="text-sm font-medium text-gray-300">状态</span>
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${status === AppStatus.ACTIVE ? 'bg-emerald-500 animate-pulse' : 'bg-gray-500'}`}></span>
              <span className="text-sm font-semibold text-white">
                {status === AppStatus.IDLE && '就绪'}
                {status === AppStatus.SELECTING_SCREEN && '选择窗口中...'}
                {status === AppStatus.ACTIVE && '监控中'}
                {status === AppStatus.ERROR && '错误 (请检查权限)'}
              </span>
            </div>
          </div>

          {/* Controls */}
          {status === AppStatus.IDLE || status === AppStatus.ERROR ? (
            <button 
              onClick={startScreenShare}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-900/20 transition-all transform active:scale-95 flex items-center justify-center gap-2"
            >
              <MonitorIcon />
              开始监控
            </button>
          ) : (
            <button 
              onClick={stopScreenShare}
              className="w-full py-4 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold shadow-lg shadow-red-900/20 transition-all transform active:scale-95 flex items-center justify-center gap-2"
            >
              <StopIcon />
              停止监控
            </button>
          )}

          {/* Preview Area */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">实时画面</label>
            <VideoPreview 
              stream={stream} 
              isActive={status === AppStatus.ACTIVE} 
              onFrameCapture={handleFrameCapture}
              intervalMs={1000} // Fast polling: Check every 1 second
            />
            {isProcessing && (
              <div className="flex items-center gap-2 justify-center text-xs text-indigo-400 mt-2">
                 <SparklesIcon />
                 <span>AI 正在快速分析...</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Content: Insights Feed */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-gray-950 relative">
        <div className="p-6 border-b border-gray-800 bg-gray-900/80 backdrop-blur sticky top-0 z-10 flex justify-between items-center">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            实时解析
            <span className="bg-gray-800 text-gray-400 text-xs px-2 py-1 rounded-full">{insights.length} 条记录</span>
          </h2>
          {insights.length > 0 && (
             <button 
               onClick={handleClearHistory} 
               className="text-xs text-gray-500 hover:text-white hover:underline"
             >
               清除历史
             </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 scroll-smooth">
          {insights.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
              <div className="w-24 h-24 bg-gray-800 rounded-full flex items-center justify-center mb-6">
                <SparklesIcon />
              </div>
              <h3 className="text-xl font-bold text-gray-300 mb-2">等待题目</h3>
              <p className="max-w-md text-gray-500">
                开始共享屏幕并滚动到题目位置。<br/>
                AI 将在此处自动检测并提供解答。
              </p>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto">
              {insights.map((insight, index) => (
                <InsightCard key={`${index}-${insight.question.substring(0, 10)}`} insight={insight} index={insights.length - 1 - index} />
              ))}
              
              <div className="text-center py-8 text-gray-600 text-sm">
                已显示所有解析
              </div>
            </div>
          )}
        </div>
        
        {/* Subtle decorative gradient at bottom */}
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-gray-950 to-transparent pointer-events-none" />
      </div>
    </div>
  );
}