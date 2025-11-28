
import React, { useState, useEffect } from 'react';
import InputForm from './components/InputForm';
import CoverPreview from './components/CoverPreview';
import { PaperData, GeneratedCover, GenerationStatus, ImageModelType } from './types';
import { DEFAULT_PAPER_DATA } from './constants';
import { generateImagePrompt, generateCoverImage } from './services/geminiService';

const App: React.FC = () => {
  const [paperData, setPaperData] = useState<PaperData>(DEFAULT_PAPER_DATA);
  const [generatedCover, setGeneratedCover] = useState<GeneratedCover | null>(null);
  const [status, setStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  
  // Default to the fast/free-tier friendly model
  const [selectedModel, setSelectedModel] = useState<ImageModelType>('gemini-2.5-flash-image');

  // Helper to safely access aistudio
  const getAIStudio = () => (window as any).aistudio;

  // Check for API key on mount
  useEffect(() => {
    const checkKey = async () => {
      const aiStudio = getAIStudio();
      if (aiStudio && await aiStudio.hasSelectedApiKey()) {
        setHasApiKey(true);
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
     const aiStudio = getAIStudio();
     if (aiStudio) {
        try {
           await aiStudio.openSelectKey();
           setHasApiKey(true);
           setErrorMsg(null); // Clear previous errors on new key
        } catch (e) {
           console.error("Failed to select key", e);
        }
     }
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    setStatus(GenerationStatus.ANALYZING);

    try {
      const aiStudio = getAIStudio();
      if (!aiStudio && !process.env.API_KEY) {
          throw new Error("API Key environment not configured.");
      }

      // 1. Analyze text and create prompt
      const prompt = await generateImagePrompt(paperData);
      
      setStatus(GenerationStatus.GENERATING_IMAGE);
      
      // 2. Generate Image with selected model
      const imageUrl = await generateCoverImage(prompt, selectedModel);

      setGeneratedCover({
        imageUrl,
        promptUsed: prompt
      });
      
      setStatus(GenerationStatus.COMPLETED);

    } catch (err: any) {
      console.error(err);
      setStatus(GenerationStatus.ERROR);
      
      // Handle specific error codes
      const msg = err.message || "";
      const isPermissionError = msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("permission");
      const isEntityNotFoundError = msg.includes("Requested entity was not found");

      if ((isPermissionError || isEntityNotFoundError) && getAIStudio()) {
         setErrorMsg("Permission Denied: Your API key cannot access this model. Please select a Paid Project key or try a different model.");
         setHasApiKey(false); // Force re-selection
      } else {
         setErrorMsg(msg || "An unexpected error occurred.");
      }
    }
  };

  const handleExport = () => {
    const exportData = {
        paper: paperData,
        generated: generatedCover,
        timestamp: new Date().toISOString(),
        model: selectedModel
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `scicover-export-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const aiStudio = getAIStudio();

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Navbar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center text-white font-bold font-serif">
                S
              </div>
              <h1 className="text-xl font-bold text-gray-900 tracking-tight">SciCover<span className="text-blue-600">Gen</span></h1>
            </div>
            
            <div className="flex items-center space-x-3">
                {hasApiKey && (
                    <button
                        onClick={handleExport}
                        className="text-gray-600 hover:text-blue-600 text-sm font-medium transition flex items-center space-x-1"
                        title="Export Project Data"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                        <span className="hidden sm:inline">Export Data</span>
                    </button>
                )}

                {!hasApiKey && aiStudio && (
                <button 
                    onClick={handleSelectKey}
                    className="text-sm bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full font-medium hover:bg-yellow-200 transition"
                >
                    Select API Key
                </button>
                )}
                
                {hasApiKey && (
                <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full border border-green-100 cursor-pointer" onClick={handleSelectKey} title="Click to change key">
                    API Key Active
                </span>
                )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {!hasApiKey && aiStudio ? (
           <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-6">
              <div className="bg-blue-50 p-6 rounded-full">
                 <svg className="w-12 h-12 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11.536 9.636a1.003 1.003 0 00-.465.405l-.465.405a2.002 2.002 0 01-2.828 0l-.405-.465A2 2 0 018 7m0 0a2 2 0 01-2-2m4 0V5a2 2 0 112 2h4.636M18 5a2 2 0 100-4 2 2 0 000 4zm-8 2a2 2 0 100-4 2 2 0 000 4z" />
                 </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Welcome to SciCover Gen</h2>
              <p className="max-w-md text-gray-600">
                Generate scientific journal covers using Google's Gemini models.
                Please select a <strong>Paid API key (GCP Project)</strong> if using Imagen or Pro models.
              </p>
              <button 
                onClick={handleSelectKey}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
              >
                Select API Key
              </button>
              <a 
                href="https://ai.google.dev/gemini-api/docs/billing" 
                target="_blank" 
                rel="noreferrer"
                className="text-sm text-blue-500 hover:underline"
              >
                Billing Information
              </a>
           </div>
        ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* Left Column: Input */}
            <div className="lg:col-span-5 h-full">
                <InputForm 
                data={paperData} 
                onChange={setPaperData} 
                onGenerate={handleGenerate}
                status={status}
                selectedModel={selectedModel}
                onModelChange={setSelectedModel}
                />
            </div>

            {/* Right Column: Preview */}
            <div className="lg:col-span-7 h-full flex flex-col">
                <CoverPreview data={paperData} coverData={generatedCover} />
                
                {errorMsg && (
                    <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm flex items-start space-x-2">
                        <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                        <div>
                            <strong>Error:</strong> {errorMsg}
                            {errorMsg.includes("Permission") && (
                                <button onClick={handleSelectKey} className="block mt-2 text-blue-600 hover:underline font-semibold">
                                    Click here to select a different API Key
                                </button>
                            )}
                        </div>
                    </div>
                )}
                
                {generatedCover && status === GenerationStatus.COMPLETED && (
                    <div className="mt-4 p-4 bg-gray-100 rounded-lg border border-gray-200 text-xs text-gray-600">
                    <span className="font-bold block mb-1">AI Prompt Used:</span>
                    {generatedCover.promptUsed}
                    </div>
                )}
            </div>
            </div>
        )}

      </main>
    </div>
  );
};

export default App;
