import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { TodoLanding } from './TodoLanding';
import { PageView } from './PageView';
import { ArchivedPagesModal } from './ArchivedPagesModal';

export const TodoModule: React.FC = () => {
  const { pageId } = useParams<{ pageId?: string }>();
  const navigate = useNavigate();
  const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);

  return (
    <div className="p-6 md:p-8 lg:p-12 max-w-6xl mx-auto">
      {pageId ? (
        <PageView
          pageId={pageId}
          onBackToOverview={() => navigate('/tasks')}
          onOpenArchived={() => setIsArchivedModalOpen(true)}
        />
      ) : (
        <TodoLanding 
          onOpenPage={(id) => navigate(`/pages/${id}`)} 
        />
      )}

      <ArchivedPagesModal
        isOpen={isArchivedModalOpen}
        onClose={() => setIsArchivedModalOpen(false)}
      />
    </div>
  );
};
