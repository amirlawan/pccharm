import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => (
  <div className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-4 text-center">
    <span className="font-mono text-sm font-semibold text-[#FF7E5F]">404 · ROUTE NOT FOUND</span>
    <h1 className="mt-3 font-display text-4xl font-extrabold text-white">Page Not Found</h1>
    <p className="mt-3 text-sm text-slate-400">
      The module or route you requested does not exist in this workspace.
    </p>
    <Link
      to="/"
      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF7E5F] px-5 py-2.5 text-sm font-semibold text-[#070A12]"
    >
      <ArrowLeft className="h-4 w-4" /> Return Home
    </Link>
  </div>
);
