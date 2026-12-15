import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileText, 
  MoreHorizontal, 
  Pin, 
  PinOff, 
  Download, 
  Trash2, 
  FileDown 
} from 'lucide-react';
import { Note } from '../../types';
import { stripMarkdown, formatNoteRowTimestamp, exportNoteAsMarkdown, exportNoteAsText } from './noteUtils';

interface NoteRowProps {
  note: Note;
  onSelect: (noteId: string) => void;
  onTogglePin: (note: Note) => void;
  onDeleteRequest: (note: Note) => void;
}

export const NoteRow: React.FC<NoteRowProps> = ({
  note,
  onSelect,
  onTogglePin,
  onDeleteRequest,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const previewText = stripMarkdown(note.content) || 'Empty note...';
  const timestamp = formatNoteRowTimestamp(note.updatedAt);

  // Close menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isMenuOpen]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.15 }}
      onClick={() => onSelect(note.id)}
      className="flex flex-col gap-3 p-4 rounded-card bg-bg-subtle/70 border border-border/80 hover:border-primary/40 hover:bg-bg-hover/50 transition-all duration-150 cursor-pointer group relative select-none"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(note.id);
        }
      }}
      aria-label={`Open note: ${note.title}`}
    >
      {/* Top Row: Icon, Title/Preview, Timestamp & Overflow Menu */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-full bg-nav-activeBg text-primary flex items-center justify-center shrink-0 transition-colors">
            <FileText className="w-4 h-4" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-title-md text-txt-primary truncate group-hover:text-primary transition-colors">
                {note.title || 'Untitled Note'}
              </h3>
              {note.pinned && (
                <Pin className="w-3.5 h-3.5 text-primary fill-primary shrink-0" />
              )}
            </div>
            <p className="text-body-sm text-txt-secondary line-clamp-2 mt-0.5">
              {previewText}
            </p>
          </div>
        </div>

        {/* Right: Timestamp & Overflow Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-body-sm text-txt-muted tabular-nums">
            {timestamp}
          </span>

          {/* Overflow Menu */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen((prev) => !prev);
              }}
              title="More note actions"
              aria-label="More actions"
              className="w-8 h-8 rounded-full hover:bg-bg-hover text-txt-muted hover:text-txt-primary flex items-center justify-center transition-colors cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {/* Action Dropdown Menu */}
            <AnimatePresence>
              {isMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.12 }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-9 z-30 bg-bg-card border border-border rounded-card shadow-modal py-1.5 w-48 text-txt-primary"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onTogglePin(note);
                    }}
                    className="w-full px-3 py-2 text-left text-body-sm font-medium hover:bg-bg-hover flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    {note.pinned ? (
                      <>
                        <PinOff className="w-4 h-4 text-txt-muted" />
                        <span>Unpin Note</span>
                      </>
                    ) : (
                      <>
                        <Pin className="w-4 h-4 text-primary" />
                        <span>Pin to Top</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      exportNoteAsMarkdown(note);
                    }}
                    className="w-full px-3 py-2 text-left text-body-sm font-medium hover:bg-bg-hover flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-txt-muted" />
                    <span>Export as Markdown</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      exportNoteAsText(note);
                    }}
                    className="w-full px-3 py-2 text-left text-body-sm font-medium hover:bg-bg-hover flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-txt-muted" />
                    <span>Export as Text</span>
                  </button>

                  <div className="border-t border-border/60 my-1" />

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onDeleteRequest(note);
                    }}
                    className="w-full px-3 py-2 text-left text-body-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 text-red-500" />
                    <span>Delete Note</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Bottom Row: Tags */}
      {note.tags && note.tags.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap pl-12">
          {note.tags.slice(0, 3).map((tag: string, tIdx: number) => (
            <span
              key={tIdx}
              className="text-label-sm bg-nav-activeBg text-primary px-2.5 py-0.5 rounded-full"
            >
              #{tag}
            </span>
          ))}
          {note.tags.length > 3 && (
            <span className="text-label-sm text-txt-muted">+{note.tags.length - 3}</span>
          )}
        </div>
      )}
    </motion.div>
  );
};

