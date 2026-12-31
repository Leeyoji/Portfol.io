'use client';

import React, { useState, useEffect } from 'react';
import { useOSStore } from '@/store/useOSStore';
import { portfolioConfig } from '@/config/portfolio';
import {
  Wifi,
  Battery,
  Volume2,
  VolumeX,
  Sliders,
  Sun,
  Moon,
  Laptop,
  Check,
  RotateCcw,
} from 'lucide-react';

export const TopBar: React.FC = () => {
  const [timeStr, setTimeStr] = useState<string>('');
  const [appleMenuOpen, setAppleMenuOpen] = useState<boolean>(false);
  const {
    activeAppId,
    windows,
    openApp,
    controlCenterOpen,
    toggleControlCenter,
    setControlCenterOpen,
    soundEnabled,
    toggleSound,
    theme,
    toggleTheme,
    wallpaperId,
    setWallpaperId,
    resetAll,
  } = useOSStore();

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatted = now.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }) + ' ' + now.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });
      setTimeStr(formatted);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const activeAppTitle = activeAppId ? windows[activeAppId]?.title.split(' - ')[0] : 'Finder';

  return (
    <>
      <header className="relative z-40 flex items-center justify-between h-7 px-3 bg-black/40 backdrop-blur-2xl border-b border-white/10 text-slate-100 text-xs select-none">
        {/* Left: Apple / Logo & Menu Items */}
        <div className="flex items-center gap-4">
          <div className="relative">
            <button
              onClick={() => {
                setAppleMenuOpen(!appleMenuOpen);
                setControlCenterOpen(false);
              }}
              className="p-1 rounded hover:bg-white/10 text-white font-bold transition-colors"
              title="System Menu"
            >
              {/* Apple SVG or stylized logo */}
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 170 170">
                <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.6-7.77-11.72-14.2-5.74-8.8-10.22-18.77-13.43-29.91-3.21-11.14-4.82-21.73-4.82-31.78 0-14.12 3.63-25.99 10.89-35.6 7.25-9.61 16.59-14.53 28.01-14.76 4.9.11 10.22 1.34 15.96 3.7 5.74 2.36 9.87 3.61 12.39 3.76 2.06-.15 6.35-1.45 12.87-3.91 6.52-2.46 11.96-3.58 16.32-3.35 12.5.76 22.48 5.66 29.93 14.7-10.98 6.63-16.36 15.82-16.14 27.56.22 9.13 3.75 16.85 10.59 23.16 6.84 6.31 15.05 10.06 24.63 11.25-2.07 6.19-4.57 12.4-7.51 18.63zM119.22 31.84c0-7.39 2.66-14.35 7.98-20.89 5.32-6.54 11.95-10.65 19.89-12.32.33 1.09.49 2.07.49 2.94 0 7.39-2.77 14.4-8.31 21.03-5.54 6.63-12.23 10.65-20.05 12.06v-2.82z" />
              </svg>
            </button>

            {/* Apple Dropdown */}
            {appleMenuOpen && (
              <div
                className="absolute top-7 left-0 w-48 rounded-xl bg-slate-900/95 border border-white/15 p-1.5 shadow-2xl backdrop-blur-2xl text-xs space-y-0.5 animate-in fade-in zoom-in-95 duration-100"
                onClick={() => setAppleMenuOpen(false)}
              >
                <button
                  onClick={() => openApp('settings')}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-600 hover:text-white transition-colors"
                >
                  About This Portfolio OS
                </button>
                <button
                  onClick={() => openApp('settings')}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-600 hover:text-white transition-colors"
                >
                  System Settings...
                </button>
                <div className="h-px bg-white/10 my-1" />
                <button
                  onClick={resetAll}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-600 hover:text-white text-rose-300 transition-colors"
                >
                  Reset Workspace State
                </button>
              </div>
            )}
          </div>

          <span className="font-bold text-white tracking-wide">{activeAppTitle}</span>

          <div className="hidden md:flex items-center gap-3 text-slate-300 text-[11px]">
            <span className="hover:text-white cursor-default">File</span>
            <span className="hover:text-white cursor-default">Edit</span>
            <span className="hover:text-white cursor-default">View</span>
            <span className="hover:text-white cursor-default">Window</span>
            <span className="hover:text-white cursor-default">Help</span>
          </div>
        </div>

        {/* Right: Controls & Time */}
        <div className="flex items-center gap-3 text-slate-200">
          <button
            onClick={toggleSound}
            className="p-1 rounded hover:bg-white/10 transition-colors"
            title={soundEnabled ? 'Mute System Sounds' : 'Unmute System Sounds'}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} className="text-slate-500" />}
          </button>

          <span title="Wi-Fi Connected (1Gbps)">
            <Wifi size={14} />
          </span>

          <div className="flex items-center gap-1" title="Battery 100% (Power Adapter)">
            <span className="text-[10px] font-mono hidden sm:inline">100%</span>
            <Battery size={14} className="text-emerald-400" />
          </div>

          <button
            onClick={() => {
              toggleControlCenter();
              setAppleMenuOpen(false);
            }}
            className={`p-1 rounded transition-colors ${
              controlCenterOpen ? 'bg-white/20 text-white' : 'hover:bg-white/10'
            }`}
            title="Control Center"
          >
            <Sliders size={14} />
          </button>

          <span className="text-[11px] font-medium tracking-tight ml-1">{timeStr}</span>
        </div>
      </header>

      {/* Control Center Modal Panel */}
      {controlCenterOpen && (
        <div
          className="fixed top-8 right-3 z-50 w-72 rounded-2xl bg-slate-900/90 border border-white/15 p-4 shadow-2xl backdrop-blur-2xl text-xs space-y-3 animate-in fade-in slide-in-from-top-2 duration-150 select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between pb-1 border-b border-white/10">
            <span className="font-semibold text-white">Control Center</span>
            <button
              onClick={() => setControlCenterOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>

          {/* Quick Toggle Cards */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={toggleTheme}
              className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-left"
            >
              <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400">
                {theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
              </div>
              <div>
                <span className="font-semibold text-white block capitalize">{theme}</span>
                <span className="text-[10px] text-slate-400">Appearance</span>
              </div>
            </button>

            <button
              onClick={toggleSound}
              className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-left"
            >
              <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </div>
              <div>
                <span className="font-semibold text-white block">
                  {soundEnabled ? 'Audio On' : 'Muted'}
                </span>
                <span className="text-[10px] text-slate-400">Feedback</span>
              </div>
            </button>
          </div>

          {/* Wallpaper Quick Switcher */}
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
              Wallpaper Backdrop
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {portfolioConfig.wallpapers.map((wp) => (
                <button
                  key={wp.id}
                  onClick={() => setWallpaperId(wp.id)}
                  title={wp.name}
                  className={`h-8 rounded-lg bg-desk border transition-all ${
                    wallpaperId === wp.id
                      ? 'border-indigo-400 scale-105 shadow-sm'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* System Info Link */}
          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
            <span>Portfolio OS v15.0</span>
            <button
              onClick={() => {
                openApp('settings');
                setControlCenterOpen(false);
              }}
              className="text-indigo-400 hover:underline"
            >
              Preferences →
            </button>
          </div>
        </div>
      )}
    </>
  );
};
