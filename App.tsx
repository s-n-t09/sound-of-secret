import React, { useState, useEffect, useRef } from 'react';
import { Upload, Download, FileAudio, Play, Pause, RefreshCw, File as FileIcon, Lock, Unlock } from 'lucide-react';
import { SupportedLanguage, AppState } from './types';
import { TRANSLATIONS } from './constants';
import { Logo } from './components/Logo';
import { encodeFileToAudio, decodeAudioToFile } from './services/qpskService';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    language: SupportedLanguage.EN,
    mode: 'encode',
    isProcessing: false,
    progress: 0,
    statusMessage: '',
    resultUrl: null,
    resultFileName: null,
    error: null,
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Auto Language Detection
  useEffect(() => {
    const browserLang = navigator.language.split('-')[0];
    const supported = Object.values(SupportedLanguage).find(l => l === browserLang);
    if (supported) {
      setState(prev => ({ ...prev, language: supported as SupportedLanguage }));
    }
  }, []);

  const t = TRANSLATIONS[state.language];
  const isRTL = state.language === SupportedLanguage.AR;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setState(prev => ({ 
        ...prev, 
        resultUrl: null, 
        error: null, 
        progress: 0,
        statusMessage: '' 
      }));
    }
  };

  const handleProcess = async () => {
    if (!selectedFile) return;

    setState(prev => ({ ...prev, isProcessing: true, progress: 0, error: null, statusMessage: t.processing }));

    try {
      if (state.mode === 'encode') {
        const audioBlob = await encodeFileToAudio(selectedFile, (p) => {
           setState(prev => ({ ...prev, progress: p }));
        });
        
        const url = URL.createObjectURL(audioBlob);
        setState(prev => ({
          ...prev,
          isProcessing: false,
          resultUrl: url,
          resultFileName: `secret_${selectedFile.name.split('.')[0]}.wav`,
          statusMessage: t.success
        }));

      } else {
        // Decode
        setState(prev => ({ ...prev, statusMessage: t.decodingInfo }));
        
        // Small delay to allow UI update
        await new Promise(r => setTimeout(r, 100));

        const result = await decodeAudioToFile(selectedFile, (p) => {
          setState(prev => ({ ...prev, progress: p }));
        });

        const url = URL.createObjectURL(result.file);
        setState(prev => ({
          ...prev,
          isProcessing: false,
          resultUrl: url,
          resultFileName: result.name,
          statusMessage: t.success
        }));
      }
    } catch (err: any) {
      console.error(err);
      setState(prev => ({
        ...prev,
        isProcessing: false,
        error: err.message || t.error,
        statusMessage: t.error
      }));
    }
  };

  const togglePlay = () => {
    if (!audioRef.current && state.resultUrl && state.mode === 'encode') {
      audioRef.current = new Audio(state.resultUrl);
      audioRef.current.onended = () => setIsPlaying(false);
    }

    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const reset = () => {
    setSelectedFile(null);
    setState(prev => ({
      ...prev,
      resultUrl: null,
      error: null,
      progress: 0,
      statusMessage: ''
    }));
    if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
    }
    setIsPlaying(false);
  };

  return (
    <div 
      className={`min-h-screen font-sans bg-slate-950 text-slate-200 selection:bg-secret-500/30 ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Header */}
      <header className="p-6 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Logo className="w-10 h-10 animate-pulse-slow" />
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-secret-300 to-secret-500 bg-clip-text text-transparent">
                {t.title}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">{t.subtitle}</p>
            </div>
          </div>

          <select 
            className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-secret-500"
            value={state.language}
            onChange={(e) => setState(prev => ({ ...prev, language: e.target.value as SupportedLanguage }))}
          >
            <option value="en">English</option>
            <option value="ar">العربية</option>
            <option value="fr">Français</option>
            <option value="it">Italiano</option>
          </select>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 md:p-12">
        
        {/* Mode Toggles */}
        <div className="flex gap-4 mb-8 justify-center">
          <button
            onClick={() => { setState(prev => ({ ...prev, mode: 'encode' })); reset(); }}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl transition-all duration-300 ${
              state.mode === 'encode' 
                ? 'bg-secret-600 text-white shadow-[0_0_20px_rgba(14,165,233,0.3)]' 
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
          >
            <Lock size={18} />
            {t.encodeTab}
          </button>
          <button
            onClick={() => { setState(prev => ({ ...prev, mode: 'decode' })); reset(); }}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl transition-all duration-300 ${
              state.mode === 'decode' 
                ? 'bg-emerald-600 text-white shadow-[0_0_20px_rgba(16,185,129,0.3)]' 
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
          >
            <Unlock size={18} />
            {t.decodeTab}
          </button>
        </div>

        {/* Info Card */}
        <div className="text-center mb-8 text-slate-400 max-w-lg mx-auto">
          {state.mode === 'encode' ? t.modeDescriptionEncode : t.modeDescriptionDecode}
        </div>

        {/* Main Interface Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden">
          {/* Background Decoration */}
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-secret-500 to-transparent opacity-50"></div>

          {!state.resultUrl ? (
            <div className="flex flex-col items-center">
              <div className="w-full h-48 border-2 border-dashed border-slate-700 rounded-2xl flex flex-col items-center justify-center bg-slate-900/50 hover:bg-slate-800/50 transition-colors group relative">
                <input 
                  type="file" 
                  onChange={handleFileChange} 
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  accept={state.mode === 'decode' ? ".wav,audio/wav,audio/x-wav,audio/wave" : "*"}
                />
                {selectedFile ? (
                  <div className="flex flex-col items-center animate-bounce-short">
                    <FileIcon className="w-12 h-12 text-secret-400 mb-2" />
                    <span className="font-semibold text-slate-200">{selectedFile.name}</span>
                    <span className="text-xs text-slate-500">{(selectedFile.size / 1024).toFixed(1)} KB</span>
                  </div>
                ) : (
                  <>
                    <Upload className="w-12 h-12 text-slate-600 mb-3 group-hover:text-secret-400 transition-colors" />
                    <p className="text-slate-400">
                      {t.dropFile} <span className="text-secret-400 font-bold cursor-pointer hover:underline">{t.browse}</span>
                    </p>
                  </>
                )}
              </div>

              {state.error && (
                <div className="mt-4 p-3 bg-red-900/20 border border-red-800 text-red-400 rounded-lg text-sm w-full text-center">
                  {state.error}
                </div>
              )}

              <button
                disabled={!selectedFile || state.isProcessing}
                onClick={handleProcess}
                className={`mt-8 w-full md:w-auto px-10 py-3 rounded-full font-bold text-lg transition-all transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                  state.mode === 'encode' 
                    ? 'bg-gradient-to-r from-secret-600 to-secret-400 hover:from-secret-500 hover:to-secret-300' 
                    : 'bg-gradient-to-r from-emerald-600 to-emerald-400 hover:from-emerald-500 hover:to-emerald-300'
                }`}
              >
                {state.isProcessing ? (
                  <span className="flex items-center gap-2">
                    <RefreshCw className="animate-spin" size={20} />
                    {state.progress.toFixed(0)}%
                  </span>
                ) : (
                   state.mode === 'encode' ? t.encodeTab : t.decodeTab
                )}
              </button>

              {state.isProcessing && (
                 <div className="w-full mt-6">
                    <p className="text-center text-xs text-secret-400 mb-2 animate-pulse">{state.statusMessage}</p>
                    <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                       <div className="bg-secret-500 h-2 rounded-full transition-all duration-300" style={{ width: `${state.progress}%`}}></div>
                    </div>
                 </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center animate-fade-in-up">
               <div className="w-20 h-20 rounded-full bg-green-900/30 flex items-center justify-center border border-green-500/50 mb-4 shadow-[0_0_30px_rgba(16,185,129,0.2)]">
                 <Download className="w-10 h-10 text-green-400" />
               </div>
               <h3 className="text-xl font-bold text-slate-100 mb-2">{t.success}</h3>
               <p className="text-slate-400 mb-8">{state.resultFileName}</p>

               <div className="flex flex-wrap gap-4 justify-center">
                 <a 
                   href={state.resultUrl} 
                   download={state.resultFileName || 'secret'}
                   className="flex items-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors text-white"
                 >
                   <Download size={20} />
                   {state.mode === 'encode' ? t.downloadAudio : t.downloadFile}
                 </a>

                 {state.mode === 'encode' && (
                   <button 
                     onClick={togglePlay}
                     className="flex items-center gap-2 px-6 py-3 bg-secret-900/50 hover:bg-secret-900 border border-secret-800 rounded-xl transition-colors text-secret-300"
                   >
                     {isPlaying ? <Pause size={20} /> : <Play size={20} />}
                     {t.playAudio}
                   </button>
                 )}

                 <button 
                    onClick={reset}
                    className="flex items-center gap-2 px-6 py-3 bg-transparent border border-slate-700 text-slate-500 hover:text-slate-300 hover:border-slate-500 rounded-xl transition-colors"
                 >
                    <RefreshCw size={20} />
                    {t.reset}
                 </button>
               </div>
            </div>
          )}
        </div>
      </main>
      
      {/* Footer */}
      <footer className="fixed bottom-0 w-full p-4 text-center text-slate-600 text-sm bg-slate-950/80 backdrop-blur-sm pointer-events-none">
        <p className="pointer-events-auto">{t.author}</p>
        <p className="text-xs opacity-50 mt-1 font-mono">QPSK Modulation Engine v1.0</p>
      </footer>
    </div>
  );
};

export default App;