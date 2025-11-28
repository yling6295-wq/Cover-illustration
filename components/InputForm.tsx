
import React, { useState, useRef } from 'react';
import { PaperData, GenerationStatus, ImageModelType } from '../types';
import { fetchPaperFromDoi } from '../services/doiService';
import { extractPaperDetails } from '../services/geminiService';

interface InputFormProps {
  data: PaperData;
  onChange: (data: PaperData) => void;
  onGenerate: () => void;
  status: GenerationStatus;
  selectedModel: ImageModelType;
  onModelChange: (model: ImageModelType) => void;
}

const InputForm: React.FC<InputFormProps> = ({ 
  data, 
  onChange, 
  onGenerate, 
  status,
  selectedModel,
  onModelChange
}) => {
  const [activeTab, setActiveTab] = useState<'manual' | 'pdf' | 'doi'>('manual');
  const [doiInput, setDoiInput] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (field: keyof PaperData, value: string) => {
    onChange({ ...data, [field]: value });
  };

  const isProcessing = status !== GenerationStatus.IDLE && status !== GenerationStatus.COMPLETED && status !== GenerationStatus.ERROR;
  
  // --- DOI Handler ---
  const handleDoiFetch = async () => {
    if (!doiInput.trim()) return;
    setIsImporting(true);
    setImportError(null);
    try {
      const fetchedData = await fetchPaperFromDoi(doiInput);
      onChange({
        ...data,
        ...fetchedData,
        // Keep existing abstract if the fetched one is empty
        abstract: fetchedData.abstract || (fetchedData.abstract === "" ? "" : data.abstract) 
      });
      if (!fetchedData.abstract) {
        setImportError("Note: Abstract could not be retrieved from DOI. Please paste it manually.");
      }
      setActiveTab('manual'); // switch back to view data
    } catch (e: any) {
      setImportError(e.message || "Failed to fetch DOI.");
    } finally {
      setIsImporting(false);
    }
  };

  // --- PDF/File Handler ---
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type (PDF or Image)
    const validTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setImportError("Unsupported file type. Please upload a PDF, PNG, or JPG.");
      return;
    }

    setIsImporting(true);
    setImportError(null);

    try {
      // Convert to base64
      const reader = new FileReader();
      reader.onload = async () => {
        const base64String = (reader.result as string).split(',')[1];
        
        try {
          // Send to Gemini
          const extractedData = await extractPaperDetails(base64String, file.type);
          onChange({
             title: extractedData.title || data.title,
             authors: extractedData.authors || data.authors,
             journal: extractedData.journal || data.journal,
             abstract: extractedData.abstract || data.abstract,
          });
          setActiveTab('manual');
        } catch (err: any) {
           console.error(err);
           setImportError("Could not extract data from file. Please ensure it is a scientific paper.");
        } finally {
           setIsImporting(false);
           // clear input
           if (fileInputRef.current) fileInputRef.current.value = '';
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setImportError("Error reading file.");
      setIsImporting(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 h-full flex flex-col">
      <h2 className="text-xl font-bold mb-4 text-gray-800">Paper Details</h2>
      
      {/* Import Tabs */}
      <div className="mb-6 bg-gray-50 p-1 rounded-lg flex space-x-1 border border-gray-200">
         <button 
           onClick={() => setActiveTab('manual')}
           className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'manual' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
         >
           Manual
         </button>
         <button 
           onClick={() => setActiveTab('doi')}
           className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'doi' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
         >
           DOI
         </button>
         <button 
           onClick={() => setActiveTab('pdf')}
           className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'pdf' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
         >
           Upload PDF
         </button>
      </div>

      {/* Import Content Area */}
      {activeTab !== 'manual' && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-100 rounded-lg animate-in fade-in slide-in-from-top-2 duration-300">
           
           {isImporting ? (
             <div className="flex flex-col items-center justify-center py-4 space-y-3">
               <svg className="animate-spin h-6 w-6 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                 <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                 <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
               </svg>
               <span className="text-sm text-blue-800 font-medium">
                 {activeTab === 'pdf' ? 'Analyzing document with Gemini...' : 'Fetching DOI metadata...'}
               </span>
             </div>
           ) : (
             <>
                {/* DOI Input */}
                {activeTab === 'doi' && (
                  <div className="space-y-3">
                    <label className="block text-xs font-semibold uppercase text-blue-800">Enter DOI</label>
                    <div className="flex space-x-2">
                       <input 
                         type="text" 
                         placeholder="10.1038/s41586-023-00000-x" 
                         className="flex-1 p-2 text-sm border border-blue-200 rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                         value={doiInput}
                         onChange={(e) => setDoiInput(e.target.value)}
                       />
                       <button 
                         onClick={handleDoiFetch}
                         className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition"
                       >
                         Fetch
                       </button>
                    </div>
                    <p className="text-[10px] text-blue-600/80">
                       Note: Some DOIs may not provide the full abstract publicly.
                    </p>
                  </div>
                )}

                {/* PDF/File Input */}
                {activeTab === 'pdf' && (
                  <div className="space-y-3">
                    <label className="block text-xs font-semibold uppercase text-blue-800">Upload Paper or Screenshot</label>
                    <div 
                      className="border-2 border-dashed border-blue-300 rounded-lg p-6 flex flex-col items-center justify-center cursor-pointer hover:bg-blue-100/50 transition bg-white"
                      onClick={() => fileInputRef.current?.click()}
                    >
                       <svg className="w-8 h-8 text-blue-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                       </svg>
                       <span className="text-sm text-blue-600 font-medium">Click to upload PDF or Image</span>
                       <span className="text-xs text-blue-400 mt-1">First page usually works best</span>
                       <input 
                         type="file" 
                         className="hidden" 
                         ref={fileInputRef} 
                         accept=".pdf,image/png,image/jpeg,image/webp"
                         onChange={handleFileUpload}
                       />
                    </div>
                  </div>
                )}

                {importError && (
                   <div className="mt-3 text-xs text-red-600 bg-red-50 p-2 rounded border border-red-100">
                     {importError}
                   </div>
                )}
             </>
           )}
        </div>
      )}

      {/* Manual Fields (Always visible/editable) */}
      <div className="space-y-4 flex-grow overflow-y-auto pr-2 custom-scrollbar">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Journal Name</label>
          <input
            type="text"
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
            value={data.journal}
            onChange={(e) => handleChange('journal', e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Article Title</label>
          <textarea
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition h-20 resize-none"
            value={data.title}
            onChange={(e) => handleChange('title', e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Authors</label>
          <input
            type="text"
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
            value={data.authors}
            onChange={(e) => handleChange('authors', e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Abstract / Key Concepts</label>
          <textarea
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition h-40"
            value={data.abstract}
            onChange={(e) => handleChange('abstract', e.target.value)}
            placeholder="Paste your abstract here..."
          />
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-gray-100 space-y-4">
        {/* Model Selector */}
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Image Generation Model</label>
          <div className="relative">
            <select
              value={selectedModel}
              onChange={(e) => onModelChange(e.target.value as ImageModelType)}
              disabled={isProcessing}
              className="w-full p-2.5 pl-3 pr-10 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 appearance-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition cursor-pointer hover:bg-gray-100"
            >
              <option value="gemini-2.5-flash-image">Gemini 2.5 Flash (Fast & Efficient)</option>
              <option value="gemini-3-pro-image-preview">Gemini 3 Pro (High Quality)</option>
              <option value="imagen-3.0-generate-001">Imagen 3 (Photorealistic)</option>
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none text-gray-500">
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </div>
          </div>
        </div>

        <button
          onClick={onGenerate}
          disabled={isProcessing}
          className={`w-full py-3 px-4 rounded-lg text-white font-semibold shadow-md transition-all flex items-center justify-center space-x-2
            ${isProcessing 
              ? 'bg-gray-400 cursor-not-allowed' 
              : 'bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 active:scale-[0.98]'
            }`}
        >
          {isProcessing ? (
             <>
               <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                 <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                 <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
               </svg>
               <span>{status === GenerationStatus.ANALYZING ? 'Analyzing Abstract...' : 'Painting Cover...'}</span>
             </>
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v11a3 3 0 106 0V4a2 2 0 00-2-2H4zm1 14a1 1 0 100-2 1 1 0 000 2zm5-1.757l4.9-4.9a2 2 0 000-2.828L13.485 5.1a2 2 0 00-2.828 0L10 5.757v8.486zM16 18H9.071l6-6H16a2 2 0 012 2v2a2 2 0 01-2 2z" clipRule="evenodd" />
              </svg>
              <span>Generate Cover Art</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default InputForm;
