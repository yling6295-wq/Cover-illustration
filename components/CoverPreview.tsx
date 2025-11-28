
import React, { useRef } from 'react';
import { PaperData, GeneratedCover } from '../types';

interface CoverPreviewProps {
  data: PaperData;
  coverData: GeneratedCover | null;
}

const CoverPreview: React.FC<CoverPreviewProps> = ({ data, coverData }) => {
  const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
  
  // Refs for generating the composite image
  const imgRef = useRef<HTMLImageElement>(null);

  const handleDownloadImageOnly = () => {
    if (!coverData?.imageUrl) return;
    const link = document.createElement("a");
    link.href = coverData.imageUrl;
    const ext = coverData.imageUrl.startsWith("data:image/jpeg") ? "jpg" : "png";
    link.download = `scicover-art-${Date.now()}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadFullCover = () => {
    if (!coverData?.imageUrl) return;

    // Create a high-res canvas
    const canvas = document.createElement('canvas');
    // Set explicit size for high quality (similar to A4 ratio)
    const width = 1200;
    const height = 1600;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Draw Background
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = coverData.imageUrl;
    
    img.onload = () => {
      // Fill with white first
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      // Draw Image (Cover)
      // Calculate aspect ratio to fill "cover" style
      const sRatio = img.width / img.height;
      const dRatio = width / height;
      let sWidth, sHeight, sx, sy;

      if (sRatio > dRatio) {
         // Image is wider
         sHeight = img.height;
         sWidth = img.height * dRatio;
         sx = (img.width - sWidth) / 2;
         sy = 0;
      } else {
         // Image is taller
         sWidth = img.width;
         sHeight = img.width / dRatio;
         sx = 0;
         sy = (img.height - sHeight) / 2;
      }
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, width, height);

      // 2. Draw Gradient Overlay (Bottom fade for text readability)
      const gradient = ctx.createLinearGradient(0, height * 0.4, 0, height);
      gradient.addColorStop(0, "rgba(0,0,0,0)");
      gradient.addColorStop(0.6, "rgba(0,0,0,0.4)");
      gradient.addColorStop(1, "rgba(0,0,0,0.85)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // 3. Draw Header (Journal Name)
      ctx.save();
      ctx.fillStyle = "#ffffff";
      // Fallback font stack
      ctx.font = "bold 140px 'Roboto Condensed', 'Arial Narrow', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const journalName = (data.journal || "JOURNAL NAME").toUpperCase();
      ctx.fillText(journalName, width / 2, 60);
      
      // Underline for Journal Name
      const textMetrics = ctx.measureText(journalName);
      const lineY = 210;
      ctx.strokeStyle = "#EAB308"; // Yellow-500
      ctx.lineWidth = 8;
      ctx.beginPath();
      // Draw line roughly matching text width
      ctx.moveTo((width - textMetrics.width) / 2, lineY);
      ctx.lineTo((width + textMetrics.width) / 2, lineY);
      ctx.stroke();
      ctx.restore();

      // 4. Draw Metadata (Top Date/Vol)
      ctx.fillStyle = "#e5e7eb";
      ctx.font = "bold 32px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${dateStr} • VOL. 420 • NO. 69`, width / 2, 230);

      // 5. Draw Title (Bottom)
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 72px 'Playfair Display', 'Times New Roman', serif";
      ctx.textAlign = "left";
      
      // Word wrap logic for Title
      const text = data.title;
      const x = 80;
      let y = height - 450; // Start position from bottom
      const maxWidth = width - 160;
      const lineHeight = 85;

      const words = text.split(' ');
      let line = '';
      
      // Check if title is too long, adjust font size if needed
      if (text.length > 100) ctx.font = "bold 60px 'Playfair Display', serif";

      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = ctx.measureText(testLine);
        const testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
          ctx.fillText(line, x, y);
          line = words[n] + ' ';
          y += lineHeight;
        } else {
          line = testLine;
        }
      }
      ctx.fillText(line, x, y);
      
      // 6. Draw Authors (Below Title)
      y += 50; // Spacing
      ctx.fillStyle = "#d1d5db"; // gray-300
      ctx.font = "normal 36px sans-serif";
      
      // Draw vertical accent line
      ctx.fillStyle = "#EAB308";
      ctx.fillRect(x - 20, y + 5, 8, 40); // small accent bar
      
      ctx.fillStyle = "#e5e7eb";
      // Truncate authors if too long for preview
      let authors = data.authors;
      const authorsMetrics = ctx.measureText(authors);
      if (authorsMetrics.width > maxWidth) {
         // simple truncation for canvas
      }
      ctx.fillText(authors, x, y + 38);

      ctx.restore();

      // 7. Download
      const link = document.createElement('a');
      link.download = `scicover-full-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png', 0.9);
      link.click();
    };
  };

  return (
    <div className="bg-gray-100 p-8 rounded-xl flex flex-col items-center justify-center h-full min-h-[600px] border border-gray-200 overflow-hidden relative group">
      
      {/* Container simulating a magazine aspect ratio (approx A4 or 3:4) */}
      <div 
        className="relative bg-white shadow-2xl overflow-hidden transition-transform duration-500 ease-in-out transform group-hover:scale-[1.02]"
        style={{ 
          width: '100%', 
          maxWidth: '500px', 
          aspectRatio: '3/4',
          contain: 'content' 
        }}
      >
        
        {/* Background Image */}
        {coverData?.imageUrl ? (
          <img 
            ref={imgRef}
            src={coverData.imageUrl} 
            alt="Journal Cover" 
            className="absolute inset-0 w-full h-full object-cover z-0"
            crossOrigin="anonymous"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center z-0">
            <p className="text-gray-400 font-serif italic text-lg">Art will appear here</p>
          </div>
        )}

        {/* Gradient Overlay for Text Readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/70 z-10 pointer-events-none"></div>

        {/* Top Header Section */}
        <div className="absolute top-0 left-0 right-0 p-6 z-20">
          <div className="border-b-4 border-yellow-500 pb-2 mb-2">
            <h1 className="text-5xl font-black text-white tracking-tighter uppercase font-sans-condensed leading-none">
              {data.journal || 'JOURNAL'}
            </h1>
          </div>
          <div className="flex justify-between items-center text-white/90 text-sm font-semibold tracking-widest uppercase">
            <span>{dateStr}</span>
            <span>Vol. 420 • No. 69</span>
            <span>www.advancedscience.com</span>
          </div>
        </div>

        {/* Floating Tags */}
        <div className="absolute top-32 right-0 z-20">
             <div className="bg-yellow-500 text-black font-bold px-4 py-1 text-xs uppercase tracking-wider shadow-lg">
                Research Article
             </div>
        </div>

        {/* Bottom Content Section */}
        <div className="absolute bottom-0 left-0 right-0 p-6 z-20 pb-12">
            
            {/* Main Title - Mimicking scientific journal typography */}
            <div className="mb-4">
                <h2 className="text-3xl font-serif-display font-bold text-white leading-tight drop-shadow-lg text-pretty">
                    {data.title}
                </h2>
            </div>

            {/* Authors */}
            <div className="border-l-2 border-yellow-500 pl-3">
                <p className="text-white/80 text-sm font-medium line-clamp-2">
                    {data.authors}
                </p>
            </div>
            
            <div className="mt-6 flex items-center space-x-2">
               <span className="w-8 h-1 bg-white/50 block"></span>
               <p className="text-white/60 text-[10px] uppercase tracking-widest">
                  Featured in this issue
               </p>
            </div>
        </div>
      </div>

      {/* Action Bar (Only visible when cover exists) */}
      {coverData?.imageUrl && (
        <div className="mt-6 flex flex-wrap gap-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 justify-center">
           <button 
             onClick={handleDownloadImageOnly}
             className="flex items-center space-x-2 px-4 py-2 bg-white text-gray-800 rounded-full shadow-lg hover:bg-gray-50 hover:shadow-xl transition font-medium text-sm border border-gray-200"
             title="Download only the AI generated artwork without text"
           >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              <span>Download Art Only</span>
           </button>

           <button 
             onClick={handleDownloadFullCover}
             className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 hover:shadow-xl transition font-medium text-sm"
             title="Download the full cover with title, authors, and journal name"
           >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
              <span>Download Full Cover</span>
           </button>
        </div>
      )}
    </div>
  );
};

export default CoverPreview;
