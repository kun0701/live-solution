import React, { useEffect, useRef } from 'react';

interface VideoPreviewProps {
  stream: MediaStream | null;
  onFrameCapture: (base64Image: string) => void;
  isActive: boolean;
  intervalMs?: number;
}

const VideoPreview: React.FC<VideoPreviewProps> = ({ 
  stream, 
  onFrameCapture, 
  isActive, 
  intervalMs = 3000 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const intervalRef = useRef<number | null>(null);

  // Handle stream attachment
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Handle Capture Loop
  useEffect(() => {
    if (!isActive || !stream) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    const captureFrame = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Resize for performance/token usage (Max width 1024px)
          const scale = Math.min(1, 1024 / video.videoWidth);
          canvas.width = video.videoWidth * scale;
          canvas.height = video.videoHeight * scale;

          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          // Get Base64 JPEG (Quality 0.7 is usually enough for text)
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          
          // Remove prefix for API
          const base64 = dataUrl.split(',')[1];
          onFrameCapture(base64);
        }
      }
    };

    // Initial capture
    captureFrame();
    
    // Interval capture
    intervalRef.current = window.setInterval(captureFrame, intervalMs);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, [isActive, stream, intervalMs, onFrameCapture]);

  return (
    <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden shadow-inner border border-gray-700">
      {!stream && (
        <div className="absolute inset-0 flex items-center justify-center text-gray-500">
          <p>等待屏幕共享...</p>
        </div>
      )}
      <video 
        ref={videoRef} 
        autoPlay 
        muted 
        playsInline 
        className="w-full h-full object-contain"
      />
      <canvas ref={canvasRef} className="hidden" />
      
      {isActive && (
        <div className="absolute top-2 right-2 flex items-center gap-2 bg-black/60 backdrop-blur-sm px-2 py-1 rounded-md border border-red-500/30">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
          </span>
          <span className="text-xs text-red-100 font-mono">实时分析中</span>
        </div>
      )}
    </div>
  );
};

export default VideoPreview;