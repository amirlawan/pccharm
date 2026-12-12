import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, Search, ArrowRight, AlertCircle, Award } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface VerifiedCertRecord {
  verification_code: string;
  holder_name: string;
  course_title: string;
  issued_at: string;
}

export const VerifyCertificatePage: React.FC = () => {
  const { code } = useParams();
  const [inputCode, setInputCode] = useState(code || '');
  const [checkedCode, setCheckedCode] = useState((code || '').trim().toUpperCase());
  const [loading, setLoading] = useState(false);
  const [record, setRecord] = useState<VerifiedCertRecord | null>(null);
  const [searched, setSearched] = useState(false);

  const runLookup = async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setCheckedCode(clean);
    setLoading(true);
    setSearched(true);
    setRecord(null);

    const { data, error } = await supabase
      .from('certificates')
      .select('verification_code, holder_name, course_title, issued_at')
      .eq('verification_code', clean)
      .maybeSingle();

    if (!error && data) {
      setRecord(data as VerifiedCertRecord);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (code) runLookup(code);
  }, [code]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(inputCode);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="rounded-3xl border border-slate-800 bg-[#0E1422] p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Credential Verification</h1>
            <p className="text-xs text-slate-400">
              Verify any PcCharm™ certificate ID directly against the live registry.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="e.g. PCC-HTML-8F4A9C"
              className="w-full rounded-xl border border-slate-700 bg-[#070A12] py-2.5 pr-4 pl-10 font-mono text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#FF7E5F] px-5 py-2.5 text-sm font-semibold text-[#070A12]"
          >
            {loading ? 'Checking...' : 'Verify'}
          </button>
        </form>

        {searched && !loading && (
          record ? (
            <div className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-6">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-emerald-300">
                <Award className="h-4 w-4" /> VERIFIED CREDENTIAL · {record.verification_code}
              </div>
              <h2 className="mt-3 font-display text-xl font-bold text-white">
                {record.holder_name}
              </h2>
              <p className="mt-1 text-sm text-slate-200">
                Completed <strong className="text-[#FF7E5F]">{record.course_title}</strong>
              </p>
              <p className="mt-2 font-mono text-xs text-slate-400">
                Issued on {new Date(record.issued_at).toLocaleDateString()}
              </p>
            </div>
          ) : (
            <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <div className="font-mono font-semibold">Credential not found: {checkedCode}</div>
                <p className="mt-1 text-amber-200/80">
                  No issued record matched this ID in the PcCharm registry. Double-check the code or ask the holder to complete 100% of the course.
                </p>
              </div>
            </div>
          )
        )}

        <div className="mt-6 border-t border-slate-800 pt-5 text-xs text-slate-400">
          Are you the credential holder?{' '}
          <Link
            to="/certificates"
            className="inline-flex items-center gap-1 font-semibold text-cyan-400 hover:underline"
          >
            Open My Certificates <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
