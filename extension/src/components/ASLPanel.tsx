import { useState, useEffect, useRef } from "react";

interface ASLPanelProps {
  onClose: () => void;
}

export default function ASLPanel({ onClose }: ASLPanelProps) {
  const [position, setPosition] = useState({ x: window.innerWidth - 300, y: 20 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const panelRef = useRef<HTMLDivElement>(null);
  const handTalkLoadedRef = useRef(false);

  // Load Hand Talk script
  useEffect(() => {
    if (handTalkLoadedRef.current) return;

    const script = document.createElement("script");
    script.src = "https://api.handtalk.me/plugin/latest/handtalk.min.js";
    script.async = true;
    script.onload = () => {
      handTalkLoadedRef.current = true;
      console.log("[ASL Panel] Hand Talk script loaded");
    };
    script.onerror = () => {
      console.error("[ASL Panel] Failed to load Hand Talk script");
    };
    document.head.appendChild(script);

    return () => {
      // Cleanup script if component unmounts
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };
  }, []);

  // Dragging handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest(".asl-close-btn")) return;
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    const newX = Math.max(0, Math.min(e.clientX - dragOffset.x, window.innerWidth - 280));
    const newY = Math.max(0, Math.min(e.clientY - dragOffset.y, window.innerHeight - 320));
    setPosition({ x: newX, y: newY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [isDragging, dragOffset]);

  return (
    <div
      ref={panelRef}
      className="asl-panel"
      style={{
        position: "fixed",
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: "280px",
        height: "320px",
        backgroundColor: "#1a1a1a",
        border: "1px solid #333",
        borderRadius: "12px",
        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.5)",
        zIndex: 10000,
        cursor: isDragging ? "grabbing" : "grab",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
      onMouseDown={handleMouseDown}
    >
      {/* Header */}
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid #333",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#222",
        }}
      >
        <span style={{ fontSize: "14px", fontWeight: 600, color: "#fff" }}>
          ASL Avatar
        </span>
        <button
          className="asl-close-btn"
          onClick={onClose}
          style={{
            background: "transparent",
            border: "none",
            color: "#999",
            fontSize: "20px",
            cursor: "pointer",
            padding: "0 4px",
            lineHeight: 1,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#fff")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#999")}
        >
          ×
        </button>
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          padding: "16px",
          overflowY: "auto",
          color: "#ccc",
          fontSize: "13px",
        }}
      >
        <div id="asl-avatar-container" style={{ width: "100%", height: "100%" }}>
          {/* Hand Talk widget will be initialized here */}
          <div style={{ textAlign: "center", padding: "20px" }}>
            <p style={{ marginBottom: "10px" }}>ASL Avatar Ready</p>
            <p style={{ fontSize: "11px", color: "#777" }}>
              Translated text will be signed here
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Function to translate ASL - can be called from meet-widget
export function translateASL(text: string) {
  if (!text || typeof text !== "string") return;

  // Check if Hand Talk is loaded
  const handTalk = (window as any).ht;
  if (handTalk && typeof handTalk.show === "function") {
    // Trigger Hand Talk with the text
    handTalk.show(text);
    console.log("[ASL Panel] Translating to ASL:", text);
  } else {
    console.warn("[ASL Panel] Hand Talk not loaded yet");
  }
}
