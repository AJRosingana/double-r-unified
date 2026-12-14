import { useState } from 'react';
import {
  downloadStandaloneHtml,
  KernelMode,
} from '../libs/double-r-integrated';
import { EngineViewport } from './components/EngineViewport';
import { AcousticsView } from './components/AcousticsView';
import { LabBlueprintView } from './components/LabBlueprintView';
import { ArchitectureView } from './components/ArchitectureView';

type WorkspaceTab = 'engine' | 'acoustics' | 'blueprint' | 'architecture';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('engine');
  const [activeKernel, setActiveKernel] = useState<KernelMode>('tesla');

  const handleSelectKernelAndLaunch = (kernel: KernelMode) => {
    setActiveKernel(kernel);
    setActiveTab('engine');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#07090E] text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-[57px] shrink-0 flex items-center justify-between gap-8 px-6 border-b border-slate-800 bg-[#0B0F17]">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('engine')}
          className="font-display text-base font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Double R Refractal
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links (4 items) */}
        <nav
          aria-label="Primary"
          className="flex items-center gap-6 text-sm font-medium"
        >
          {(
            [
              { id: 'engine', label: 'Optical Engine' },
              { id: 'acoustics', label: 'Acoustics' },
              { id: 'blueprint', label: 'Lab Blueprint' },
              { id: 'architecture', label: 'Architecture' },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'border-cyan-400 text-slate-50'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={downloadStandaloneHtml}
            className="px-4 py-2 text-xs font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export HTML5
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 min-h-0">
        {activeTab === 'engine' && (
          <EngineViewport
            activeKernel={activeKernel}
            onKernelChange={setActiveKernel}
            onExportHtml={downloadStandaloneHtml}
          />
        )}
        {activeTab === 'acoustics' && (
          <AcousticsView onLoadKernelInEngine={handleSelectKernelAndLaunch} />
        )}
        {activeTab === 'blueprint' && (
          <LabBlueprintView
            activeKernel={activeKernel}
            onSelectKernelAndLaunch={handleSelectKernelAndLaunch}
          />
        )}
        {activeTab === 'architecture' && (
          <ArchitectureView
            onExportHtml={downloadStandaloneHtml}
            onOpenEngine={() => setActiveTab('engine')}
            onOpenAcoustics={() => setActiveTab('acoustics')}
          />
        )}
      </main>
    </div>
  );
}
