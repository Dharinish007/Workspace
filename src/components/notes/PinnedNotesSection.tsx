import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pin, Code, BookOpen, Target, FileText } from 'lucide-react';
import { Note } from '../../types';

interface PinnedNotesSectionProps {
  pinnedNotes: Note[];
  onSelectNote: (noteId: string) => void;
  onTogglePin: (note: Note) => void;
  onReorder: (orderedIds: string[]) => void;
}

export const PinnedNotesSection: React.FC<PinnedNotesSectionProps> = ({
  pinnedNotes,
  onSelectNote,
  onTogglePin,
  onReorder,
}) => {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  if (pinnedNotes.length === 0) return null;

  const handleDragStart = (index: number, e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', String(index));
    e.dataTransfer.effectAllowed = 'move';
    setDraggedIndex(index);
  };

  const handleDragOver = (index: number, e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragLeave = (index: number) => {
    if (dragOverIndex === index) {
      setDragOverIndex(null);
    }
  };

  const handleDrop = (targetIndex: number, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverIndex(null);
    const sourceIndexStr = e.dataTransfer.getData('text/plain');
    const sourceIndex = sourceIndexStr ? parseInt(sourceIndexStr, 10) : draggedIndex;

    setDraggedIndex(null);

    if (sourceIndex === null || isNaN(sourceIndex) || sourceIndex === targetIndex) {
      return;
    }

    const reordered = [...pinnedNotes];
    const [movedNote] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, movedNote);
    onReorder(reordered.map((n) => n.id));
  };

  // Accent palette matching Stitch (Blue, Emerald, Violet, Amber)
  const getCardAccent = (note: Note, idx: number) => {
    const titleLower = note.title.toLowerCase();
    const tagsLower = (note.tags || []).map((t: string) => t.toLowerCase());

    if (note.icon === 'Code' || titleLower.includes('spring') || titleLower.includes('code') || tagsLower.includes('java')) {
      return {
        iconBg: 'bg-nav-activeBg text-primary',
        pinColor: 'text-primary fill-primary',
        hoverBorder: 'hover:border-primary/60',
        tagClass: 'bg-nav-activeBg text-primary',
        icon: <Code className="w-4 h-4" />,
      };
    }
    if (note.icon === 'BookOpen' || titleLower.includes('rag') || titleLower.includes('concept') || tagsLower.includes('ai')) {
      return {
        iconBg: 'bg-stitch-violet-bg dark:bg-violet-500/15 text-stitch-violet dark:text-violet-400',
        pinColor: 'text-stitch-violet dark:text-violet-400 fill-current',
        hoverBorder: 'hover:border-stitch-violet/60',
        tagClass: 'bg-stitch-violet-bg dark:bg-violet-500/15 text-primary dark:text-violet-300',
        icon: <BookOpen className="w-4 h-4" />,
      };
    }
    if (note.icon === 'Target' || titleLower.includes('security') || titleLower.includes('auth') || tagsLower.includes('auth')) {
      return {
        iconBg: 'bg-stitch-emerald-bg dark:bg-emerald-500/15 text-stitch-emerald dark:text-emerald-400',
        pinColor: 'text-stitch-emerald dark:text-emerald-400 fill-current',
        hoverBorder: 'hover:border-stitch-emerald/60',
        tagClass: 'bg-stitch-emerald-bg dark:bg-emerald-500/15 text-stitch-emerald dark:text-emerald-300',
        icon: <Target className="w-4 h-4" />,
      };
    }

    const cycle = idx % 4;
    if (cycle === 1) {
      return {
        iconBg: 'bg-stitch-emerald-bg dark:bg-emerald-500/15 text-stitch-emerald dark:text-emerald-400',
        pinColor: 'text-stitch-emerald dark:text-emerald-400 fill-current',
        hoverBorder: 'hover:border-stitch-emerald/60',
        tagClass: 'bg-stitch-emerald-bg dark:bg-emerald-500/15 text-stitch-emerald dark:text-emerald-300',
        icon: <FileText className="w-4 h-4" />,
      };
    }
    if (cycle === 2) {
      return {
        iconBg: 'bg-stitch-violet-bg dark:bg-violet-500/15 text-stitch-violet dark:text-violet-400',
        pinColor: 'text-stitch-violet dark:text-violet-400 fill-current',
        hoverBorder: 'hover:border-stitch-violet/60',
        tagClass: 'bg-stitch-violet-bg dark:bg-violet-500/15 text-primary dark:text-violet-300',
        icon: <FileText className="w-4 h-4" />,
      };
    }
    if (cycle === 3) {
      return {
        iconBg: 'bg-stitch-amber-bg dark:bg-amber-500/15 text-amber-700 dark:text-amber-400',
        pinColor: 'text-amber-600 dark:text-amber-400 fill-current',
        hoverBorder: 'hover:border-stitch-amber/60',
        tagClass: 'bg-stitch-amber-bg dark:bg-amber-500/15 text-amber-800 dark:text-amber-300',
        icon: <FileText className="w-4 h-4" />,
      };
    }
    return {
      iconBg: 'bg-nav-activeBg text-primary',
      pinColor: 'text-primary fill-primary',
      hoverBorder: 'hover:border-primary/60',
      tagClass: 'bg-nav-activeBg text-primary',
      icon: <FileText className="w-4 h-4" />,
    };
  };

  return (
    <section className="stitch-card p-6 sm:p-8 flex flex-col gap-5">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-nav-activeBg text-primary flex items-center justify-center shrink-0">
            <Pin className="w-4 h-4" />
          </span>
          <h2 className="text-title-lg text-txt-primary tracking-tight">Pinned Notes</h2>
          <span className="text-label-md bg-nav-activeBg text-primary px-2.5 py-0.5 rounded-full tabular-nums">
            {pinnedNotes.length}
          </span>
        </div>
        <span className="text-body-sm text-txt-muted hidden sm:inline">Drag to reorder</span>
      </div>

      {/* 4-Column Responsive Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <AnimatePresence mode="popLayout">
          {pinnedNotes.map((note, idx) => {
            const isDragging = draggedIndex === idx;
            const isOver = dragOverIndex === idx;
            const accent = getCardAccent(note, idx);

            return (
              <div
                key={note.id}
                draggable
                onDragStart={(e) => handleDragStart(idx, e)}
                onDragOver={(e) => handleDragOver(idx, e)}
                onDragLeave={() => handleDragLeave(idx)}
                onDrop={(e) => handleDrop(idx, e)}
                onDragEnd={() => {
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                }}
                className="h-full"
              >
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: isDragging ? 0.4 : 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => onSelectNote(note.id)}
                  className={`h-full flex flex-col justify-between gap-4 bg-bg-subtle/70 border rounded-card p-5 transition-all duration-150 cursor-grab active:cursor-grabbing select-none group relative ${
                    isOver
                      ? 'border-primary ring-2 ring-primary/30 scale-[1.02]'
                      : `border-border/80 ${accent.hoverBorder}`
                  }`}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNote(note.id);
                    }
                  }}
                  aria-label={`Pinned note: ${note.title}`}
                >
                  {/* Top Row: Icon Badge & Unpin Button */}
                  <div className="flex items-start justify-between gap-2">
                    <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${accent.iconBg}`}>
                      {accent.icon}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePin(note);
                      }}
                      title="Unpin note"
                      aria-label="Unpin note"
                      className="w-7 h-7 rounded-full hover:bg-bg-hover flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Pin className={`w-4 h-4 ${accent.pinColor}`} />
                    </button>
                  </div>

                  {/* Title */}
                  <h3 className="text-title-md text-txt-primary group-hover:text-primary transition-colors line-clamp-2">
                    {note.title || 'Untitled Note'}
                  </h3>

                  {/* Tags */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-auto">
                    {note.tags && note.tags.length > 0 ? (
                      note.tags.slice(0, 3).map((tag, tIdx) => (
                        <span
                          key={tIdx}
                          className={`text-label-sm px-2.5 py-0.5 rounded-full ${accent.tagClass}`}
                        >
                          #{tag}
                        </span>
                      ))
                    ) : (
                      <span className="text-label-sm text-txt-muted italic">No tags</span>
                    )}
                  </div>
                </motion.div>
              </div>
            );
          })}
        </AnimatePresence>
      </div>
    </section>
  );
};
