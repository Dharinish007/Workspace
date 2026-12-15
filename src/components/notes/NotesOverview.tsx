import React, { useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, 
  Upload, 
  Pin, 
  Tag as TagIcon, 
  LayoutGrid, 
  List as ListIcon, 
  ChevronDown, 
  FileText,
  X,
  Settings
} from 'lucide-react';
import { Note } from '../../types';
import { PinnedNotesSection } from './PinnedNotesSection';
import { NoteRow } from './NoteRow';
import { DeleteNoteModal } from './DeleteNoteModal';
import { groupNotesByLastModified } from './noteUtils';

interface NotesOverviewProps {
  notes: Note[];
  onSelectNote: (noteId: string) => void;
  onCreateNewNote: () => void;
  onTogglePin: (note: Note) => void;
  onDeleteNote: (noteId: string) => void;
  onReorderPinnedNotes: (orderedIds: string[]) => void;
  onImportNotes: (files: File[]) => void;
}

type SortOption = 'recent' | 'oldest' | 'title-asc' | 'title-desc';

export const NotesOverview: React.FC<NotesOverviewProps> = ({
  notes,
  onSelectNote,
  onCreateNewNote,
  onTogglePin,
  onDeleteNote,
  onReorderPinnedNotes,
  onImportNotes,
}) => {
  const { settings } = useWorkspace();
  const navigate = useNavigate();

  // Filters & View State
  const [isPinnedOnly, setIsPinnedOnly] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>(() => {
    return (settings?.modules?.notes?.defaultSort as SortOption) || 'recent';
  });
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    return settings?.modules?.notes?.defaultViewMode === 'grid' ? 'grid' : 'list';
  });

  // Dropdown states
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const [isTagDropdownOpen, setIsTagDropdownOpen] = useState(false);

  // Deletion modal state
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);

  // Hidden File input for import
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Extract all unique tags with count
  const allTagsWithCount = useMemo(() => {
    const map = new Map<string, number>();
    notes.forEach((note) => {
      (note.tags || []).forEach((tag: string) => {
        const clean = tag.trim().toLowerCase();
        if (clean) {
          map.set(clean, (map.get(clean) || 0) + 1);
        }
      });
    });
    return Array.from(map.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [notes]);

  // Filtered & sorted notes based on Pinned toggle, selected tag, and sortOption
  const filteredNotes = useMemo(() => {
    const filtered = notes.filter((note) => {
      if (isPinnedOnly && !note.pinned) return false;
      if (selectedTag && !note.tags.map((t: string) => t.toLowerCase()).includes(selectedTag.toLowerCase())) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortOption) {
        case 'oldest':
          return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        case 'title-asc':
          return (a.title || '').localeCompare(b.title || '');
        case 'title-desc':
          return (b.title || '').localeCompare(a.title || '');
        case 'recent':
        default:
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
    });
  }, [notes, isPinnedOnly, selectedTag, sortOption]);

  // Separate pinned and remaining notes
  const pinnedNotes = useMemo(() => {
    return filteredNotes
      .filter((n) => n.pinned)
      .sort((a, b) => (a.pinnedOrder ?? 0) - (b.pinnedOrder ?? 0));
  }, [filteredNotes]);

  // Group remaining non-pinned notes by last modified date (or all if pinned toggle is on)
  const groupedRemainingNotes = useMemo(() => {
    // If pinned only is active, non-pinned won't show
    const remaining = isPinnedOnly ? [] : filteredNotes.filter((n) => !n.pinned);
    return groupNotesByLastModified(remaining);
  }, [filteredNotes, isPinnedOnly]);

  // Masthead summary metrics
  const totalPinnedCount = useMemo(() => notes.filter((n) => n.pinned).length, [notes]);
  const recentNotesCount = useMemo(() => {
    const groupedAll = groupNotesByLastModified(notes.filter((n) => !n.pinned));
    return groupedAll.today.length + groupedAll.yesterday.length;
  }, [notes]);

  // Handle file import selection
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onImportNotes(Array.from(files));
      e.target.value = '';
    }
  };

  // Drag and drop file onto container
  const handleDragOverFile = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeaveFile = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
  };

  const handleDropFile = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onImportNotes(Array.from(e.dataTransfer.files));
    }
  };

  const sortLabel = useMemo(() => {
    switch (sortOption) {
      case 'recent':
        return 'All Notes';
      case 'oldest':
        return 'Oldest First';
      case 'title-asc':
        return 'Title (A-Z)';
      case 'title-desc':
        return 'Title (Z-A)';
      default:
        return 'All Notes';
    }
  }, [sortOption]);

  return (
    <div
      onDragOver={handleDragOverFile}
      onDragLeave={handleDragLeaveFile}
      onDrop={handleDropFile}
      className="p-6 sm:p-8 lg:p-12 max-w-5xl w-full mx-auto flex flex-col gap-8 relative min-h-full"
    >
      {/* Drag & Drop File Overlay */}
      <AnimatePresence>
        {isDraggingFile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 bg-primary/10 border-2 border-dashed border-primary rounded-card backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center select-none"
          >
            <div className="w-16 h-16 rounded-card bg-primary text-white flex items-center justify-center shadow-lg mb-3">
              <Upload className="w-8 h-8" />
            </div>
            <h3 className="text-title-lg text-txt-primary">Drop Markdown or Text files to import</h3>
            <p className="text-body-sm text-txt-secondary mt-1">Supports .md and .txt files</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.txt,text/markdown,text/plain"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Editorial Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-border/80">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-sm font-semibold text-primary uppercase tracking-widest">
              Knowledge Base
            </span>
            <h1 className="text-headline-lg sm:text-display-lg text-txt-primary tracking-tight tabular-nums text-balance">
              My Notes
            </h1>
          </div>

          {/* Inline Metrics */}
          <div className="flex flex-wrap items-baseline gap-8">
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-primary">{totalPinnedCount}</span>
              <span className="metric-secondary text-txt-secondary">pinned</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-emerald dark:text-emerald-400">{recentNotesCount}</span>
              <span className="metric-secondary text-txt-secondary">recent</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="metric-primary text-stitch-violet dark:text-violet-400">{notes.length}</span>
              <span className="metric-secondary text-txt-secondary">total notes</span>
            </div>
          </div>
        </div>

        {/* Action Buttons: Import + New Note + Settings */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full stitch-card text-txt-primary hover:text-primary hover:border-primary/40 text-label-lg transition-colors cursor-pointer"
            title="Import Markdown or Text files (.md, .txt)"
          >
            <Upload className="w-4 h-4 text-txt-secondary" />
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={onCreateNewNote}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-white text-label-lg shadow-xs transition-colors cursor-pointer group"
          >
            <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
            <span>New Note</span>
          </button>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => navigate('/settings?tab=journal_notes')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full stitch-card text-txt-secondary hover:text-txt-primary transition-colors cursor-pointer"
            title="Journal & Notes Settings"
            aria-label="Journal & Notes Settings"
          >
            <Settings className="w-4 h-4" />
          </motion.button>
        </div>
      </header>

      {/* Filter & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {/* All Notes / Sort Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsSortDropdownOpen((prev) => !prev);
                setIsTagDropdownOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer ${
                !isPinnedOnly
                  ? 'bg-primary text-white shadow-xs'
                  : 'stitch-card text-txt-primary hover:text-primary'
              }`}
            >
              <span>{sortLabel}</span>
              <ChevronDown className="w-4 h-4 opacity-80" />
            </button>

            {isSortDropdownOpen && (
              <div className="absolute left-0 top-10 z-30 bg-bg-card border border-border rounded-card shadow-modal py-1.5 w-44 text-txt-primary text-body-sm">
                <button
                  type="button"
                  onClick={() => {
                    setSortOption('recent');
                    setIsSortDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left font-medium hover:bg-bg-hover transition-colors ${
                    sortOption === 'recent' ? 'text-primary font-semibold' : ''
                  }`}
                >
                  All Notes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortOption('oldest');
                    setIsSortDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left font-medium hover:bg-bg-hover transition-colors ${
                    sortOption === 'oldest' ? 'text-primary font-semibold' : ''
                  }`}
                >
                  Oldest First
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortOption('title-asc');
                    setIsSortDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left font-medium hover:bg-bg-hover transition-colors ${
                    sortOption === 'title-asc' ? 'text-primary font-semibold' : ''
                  }`}
                >
                  Title (A-Z)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortOption('title-desc');
                    setIsSortDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left font-medium hover:bg-bg-hover transition-colors ${
                    sortOption === 'title-desc' ? 'text-primary font-semibold' : ''
                  }`}
                >
                  Title (Z-A)
                </button>
              </div>
            )}
          </div>

          {/* Pinned Toggle Pill */}
          <button
            type="button"
            onClick={() => setIsPinnedOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer ${
              isPinnedOnly
                ? 'bg-primary text-white shadow-xs'
                : 'stitch-card text-txt-primary hover:text-primary'
            }`}
          >
            <Pin className={`w-3.5 h-3.5 ${isPinnedOnly ? 'fill-white text-white' : 'text-primary'}`} />
            <span>Pinned</span>
          </button>

          {/* Tags Filter Dropdown Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsTagDropdownOpen((prev) => !prev);
                setIsSortDropdownOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-label-lg transition-colors cursor-pointer ${
                selectedTag
                  ? 'bg-nav-activeBg border border-primary/40 text-primary'
                  : 'stitch-card text-txt-primary hover:text-primary'
              }`}
            >
              <TagIcon className="w-3.5 h-3.5 text-stitch-violet dark:text-violet-400" />
              <span>{selectedTag ? `#${selectedTag}` : 'Tags'}</span>
              <ChevronDown className="w-4 h-4 opacity-70" />
            </button>

            {isTagDropdownOpen && (
              <div className="absolute left-0 top-10 z-30 bg-bg-card border border-border rounded-card shadow-modal py-1.5 w-48 max-h-60 overflow-y-auto scrollbar-thin text-txt-primary text-body-sm">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTag(null);
                    setIsTagDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left font-medium hover:bg-bg-hover flex items-center justify-between transition-colors ${
                    selectedTag === null ? 'text-primary font-semibold bg-nav-activeBg' : ''
                  }`}
                >
                  <span>All Tags</span>
                  <span className="text-label-sm text-txt-muted tabular-nums">{notes.length}</span>
                </button>
                {allTagsWithCount.map(({ tag, count }) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSelectedTag(tag);
                      setIsTagDropdownOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left font-medium hover:bg-bg-hover flex items-center justify-between transition-colors ${
                      selectedTag === tag ? 'text-primary font-semibold bg-nav-activeBg' : ''
                    }`}
                  >
                    <span>#{tag}</span>
                    <span className="text-label-sm text-txt-muted tabular-nums">{count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Reset active tag badge */}
          {selectedTag && (
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className="inline-flex items-center gap-1 text-label-md text-txt-muted hover:text-txt-primary py-1.5 px-3 rounded-full hover:bg-bg-hover transition-colors cursor-pointer"
              title="Clear tag filter"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Right: Grid / List View Toggle */}
        <div className="inline-flex items-center p-1 rounded-full stitch-card">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            title="Grid view"
            aria-label="Grid view"
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-nav-activeBg text-nav-activeText'
                : 'text-txt-secondary hover:text-txt-primary'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            title="List view"
            aria-label="List view"
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-nav-activeBg text-nav-activeText'
                : 'text-txt-secondary hover:text-txt-primary'
            }`}
          >
            <ListIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Pinned Notes Section */}
      {pinnedNotes.length > 0 && (
        <PinnedNotesSection
          pinnedNotes={pinnedNotes}
          onSelectNote={onSelectNote}
          onTogglePin={onTogglePin}
          onReorder={onReorderPinnedNotes}
        />
      )}

      {/* Date-Grouped Notes (Today, Yesterday, Older) */}
      {!isPinnedOnly && (
        <div className={viewMode === 'grid' ? 'grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch' : 'flex flex-col gap-6'}>
          {/* Today Group */}
          {groupedRemainingNotes.today.length > 0 && (
            <section className="stitch-card p-6 sm:p-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-title-lg text-txt-primary tracking-tight tabular-nums">
                  {groupedRemainingNotes.todayLabel}
                </h2>
                <span className="text-label-sm bg-stitch-emerald-bg dark:bg-emerald-500/15 text-stitch-emerald dark:text-emerald-400 px-2.5 py-0.5 rounded-full tabular-nums">
                  {groupedRemainingNotes.today.length} {groupedRemainingNotes.today.length === 1 ? 'note' : 'notes'}
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {groupedRemainingNotes.today.map((note) => (
                  <NoteRow
                    key={note.id}
                    note={note}
                    onSelect={onSelectNote}
                    onTogglePin={onTogglePin}
                    onDeleteRequest={(n) => setNoteToDelete(n)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Yesterday Group */}
          {groupedRemainingNotes.yesterday.length > 0 && (
            <section className="stitch-card p-6 sm:p-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-title-lg text-txt-primary tracking-tight tabular-nums">
                  {groupedRemainingNotes.yesterdayLabel}
                </h2>
                <span className="text-label-sm bg-stitch-violet-bg dark:bg-violet-500/15 text-primary dark:text-violet-300 px-2.5 py-0.5 rounded-full tabular-nums">
                  {groupedRemainingNotes.yesterday.length} {groupedRemainingNotes.yesterday.length === 1 ? 'note' : 'notes'}
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {groupedRemainingNotes.yesterday.map((note) => (
                  <NoteRow
                    key={note.id}
                    note={note}
                    onSelect={onSelectNote}
                    onTogglePin={onTogglePin}
                    onDeleteRequest={(n) => setNoteToDelete(n)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Older Group */}
          {groupedRemainingNotes.older.length > 0 && (
            <section className={`stitch-card p-6 sm:p-8 flex flex-col gap-4 ${viewMode === 'grid' ? 'lg:col-span-2' : ''}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-title-lg text-txt-primary tracking-tight tabular-nums">
                  {groupedRemainingNotes.olderLabel}
                </h2>
                <span className="text-label-sm bg-bg-subtle text-txt-secondary px-2.5 py-0.5 rounded-full tabular-nums">
                  {groupedRemainingNotes.older.length} {groupedRemainingNotes.older.length === 1 ? 'note' : 'notes'}
                </span>
              </div>
              <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : 'flex flex-col gap-3'}>
                {groupedRemainingNotes.older.map((note) => (
                  <NoteRow
                    key={note.id}
                    note={note}
                    onSelect={onSelectNote}
                    onTogglePin={onTogglePin}
                    onDeleteRequest={(n) => setNoteToDelete(n)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Empty State when no notes match filters */}
      {filteredNotes.length === 0 && (
        <div className="p-10 text-center stitch-card max-w-md mx-auto my-8 space-y-3">
          <div className="w-12 h-12 rounded-full bg-nav-activeBg text-primary mx-auto flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <h4 className="text-title-lg text-txt-primary">No notes found</h4>
          <p className="text-body-sm text-txt-secondary leading-relaxed">
            {selectedTag || isPinnedOnly
              ? 'No notes match the current filters. Try resetting the filters or creating a new note.'
              : 'You have not created any notes yet. Click "+ New Note" above or drop Markdown files here to get started.'}
          </p>
          {(selectedTag || isPinnedOnly) && (
            <button
              type="button"
              onClick={() => {
                setSelectedTag(null);
                setIsPinnedOnly(false);
              }}
              className="mt-2 px-5 py-2 bg-primary text-white text-label-lg rounded-full hover:bg-primary-hover transition-colors"
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteNoteModal
        isOpen={noteToDelete !== null}
        note={noteToDelete}
        onClose={() => setNoteToDelete(null)}
        onConfirm={() => {
          if (noteToDelete) {
            onDeleteNote(noteToDelete.id);
            setNoteToDelete(null);
          }
        }}
      />
    </div>
  );
};

