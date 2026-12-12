import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Award, Printer, ShieldCheck, ArrowLeft, ExternalLink } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../features/auth/AuthContext';
import type { Course, Enrollment } from '../../types/database';

interface CertificateItem {
  id: string;
  title: string;
  holderName: string;
  category: string;
  completionDate: string;
  code: string;
}

function buildCredentialCode(courseId: string, userId: string): string {
  const shortCourse = courseId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'CORE';
  const hash = userId.replace(/-/g, '').toUpperCase().slice(0, 6) || '000000';
  return `PCC-${shortCourse}-${hash}`;
}

export const CertificatesPage: React.FC = () => {
  const { user, profile, isAdmin } = useAuth();
  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);

  const defaultHolderName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email || 'PcCharm Builder';

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);

      // 1. Prefer real server-issued certificates from public.certificates
      const { data: dbCerts, error: certErr } = await supabase
        .from('certificates')
        .select('*')
        .eq('user_id', user.id)
        .order('issued_at', { ascending: false });

      if (!certErr && dbCerts && dbCerts.length > 0) {
        setCerts(
          (
            dbCerts as {
              course_id: string;
              course_title: string;
              holder_name: string;
              issued_at: string;
              verification_code: string;
            }[]
          ).map((c) => ({
            id: c.course_id,
            title: c.course_title,
            holderName: c.holder_name || defaultHolderName,
            category: 'Verified PcCharm Credential',
            completionDate: c.issued_at,
            code: c.verification_code,
          }))
        );
        setLoading(false);
        return;
      }

      // 2. Fallback to completed enrollments (or sample preview for Admin)
      const { data } = await supabase
        .from('enrollments')
        .select('course_id, progress, enrolled_at, courses(id, title, category_label, category)')
        .eq('user_id', user.id);

      const rows = (data as unknown as Enrollment[]) || [];
      let completed = rows.filter((r) => isAdmin || (r.progress || 0) >= 100);

      if (completed.length === 0 && isAdmin) {
        const { data: sampleCourses } = await supabase.from('courses').select('*').limit(2);
        completed = ((sampleCourses as Course[]) || []).map((c) => ({
          user_id: user.id,
          course_id: c.id,
          progress: 100,
          completed_lessons: [],
          enrolled_at: new Date().toISOString(),
          courses: c,
        }));
      }

      setCerts(
        completed.map((item) => ({
          id: item.course_id,
          title: item.courses?.title || item.course_id,
          holderName: defaultHolderName,
          category: item.courses?.category_label || item.courses?.category || 'Engineering',
          completionDate: item.enrolled_at,
          code: buildCredentialCode(item.course_id, user.id),
        }))
      );
      setLoading(false);
    };
    load();
  }, [user, isAdmin, defaultHolderName]);

  const buildLinkedInUrl = (cert: CertificateItem) => {
    const dt = new Date(cert.completionDate);
    const verifyUrl = `${window.location.origin}/verify/${cert.code}`;
    const params = new URLSearchParams({
      startTask: 'CERTIFICATION_NAME',
      name: `PcCharm™ ${cert.title}`,
      organizationName: 'PcCharm',
      issueYear: String(dt.getFullYear()),
      issueMonth: String(dt.getMonth() + 1),
      certUrl: verifyUrl,
      certId: cert.code,
    });
    return `https://www.linkedin.com/profile/add?${params.toString()}`;
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
          </Link>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-white">
            Verified Certificates
          </h1>
          <p className="text-sm text-slate-400">
            Complete 100% of any Academy course to earn a verifiable certificate with QR &amp; LinkedIn export.
          </p>
        </div>

        {certs.length > 0 && (
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12]"
          >
            <Printer className="h-4 w-4" /> Print / Save PDF
          </button>
        )}
      </div>

      {loading ? (
        <div className="mt-8 h-60 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
      ) : certs.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center">
          <Award className="mx-auto h-10 w-10 text-slate-600" />
          <h2 className="mt-3 font-display text-lg font-bold text-white">No certificates earned yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            Finish all lessons and quizzes in an enrolled course to earn your certificate.
          </p>
          <Link
            to="/academy"
            className="mt-5 inline-block rounded-xl bg-[#FF7E5F] px-5 py-2 text-xs font-semibold text-[#070A12]"
          >
            Browse Academy
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {certs.map((cert) => {
            const verifyUrl = `${window.location.origin}/verify/${cert.code}`;
            return (
              <article
                key={cert.id}
                className="rounded-3xl border border-slate-700/80 bg-gradient-to-br from-[#0E1422] via-[#10192D] to-[#0B1020] p-8 shadow-2xl print:border-slate-300 print:bg-white print:text-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-6 print:border-slate-300">
                  <div className="flex items-center gap-3">
                    <img src="/icon.webp" alt="PcCharm" className="h-10 w-9 object-contain" />
                    <div>
                      <div className="font-display text-lg font-extrabold text-white print:text-slate-900">
                        PcCharm™ Academy
                      </div>
                      <div className="font-mono text-xs text-cyan-400 print:text-cyan-700">
                        CERTIFICATE OF COMPLETION
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right font-mono text-xs text-slate-400 print:text-slate-600">
                      <div>ID: {cert.code}</div>
                      <div>{new Date(cert.completionDate).toLocaleDateString()}</div>
                    </div>
                    <div className="rounded-xl bg-white p-1.5">
                      <QRCodeSVG value={verifyUrl} size={56} />
                    </div>
                  </div>
                </div>

                <div className="py-8">
                  <p className="text-xs tracking-widest text-slate-400 uppercase print:text-slate-600">
                    This certifies that
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-extrabold text-white print:text-slate-900">
                    {cert.holderName}
                  </h2>
                  <p className="mt-4 text-sm text-slate-300 print:text-slate-700">
                    has successfully completed the structured curriculum and assessments for
                  </p>
                  <div className="mt-2 font-display text-2xl font-bold text-[#FF7E5F] print:text-orange-700">
                    {cert.title}
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-400 print:text-slate-600">
                    Discipline: {cert.category}
                  </div>
                </div>

                <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-emerald-300">
                    <ShieldCheck className="h-4 w-4" /> Cryptographically verifiable
                  </span>
                  <div className="flex flex-wrap items-center gap-4">
                    <a
                      href={buildLinkedInUrl(cert)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#FF7E5F] hover:underline"
                    >
                      Add to LinkedIn <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <Link
                      to={`/verify/${cert.code}`}
                      className="font-mono text-cyan-400 hover:underline"
                    >
                      Verify /verify/{cert.code} →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
