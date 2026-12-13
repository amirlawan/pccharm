import { Link } from 'react-router-dom';
import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const CourseCard = ({ course, index, isEnrolled, onEnroll }) => {
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState(''); // '' | 'submitting' | 'success' | 'validation_error' | 'server_error'
    const [errorMessage, setErrorMessage] = useState('');

    const handleNotifySubmit = async (e) => {
        e.preventDefault();

        if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
            setStatus('validation_error');
            return;
        }

        setStatus('submitting');

        const { error } = await supabase
            .from('course_waitlist')
            .insert([{ email }]);

        if (error) {
            console.error('Waitlist error:', error);
            setErrorMessage(error.message || error.details || 'Unknown database error');
            setStatus('server_error');
        } else {
            setStatus('success');
            setEmail('');
        }
    };

    const getLevelBadgeClass = (lvl) => {
        const val = (lvl || '').toLowerCase();
        if (val === 'beginner') return 'st-badge-beginner';
        if (val === 'intermediate') return 'st-badge-intermediate';
        return 'st-badge-expert';
    };

    const getXpReward = (lvl) => {
        const val = (lvl || '').toLowerCase();
        if (val === 'advanced' || val === 'expert') return '+200 XP';
        if (val === 'intermediate') return '+120 XP';
        return '+100 XP';
    };

    if (course.isPlaceholder || course.is_placeholder) {
        return (
            <div className="col-lg-4 col-md-6">
                <article className="st-card st-card-hover p-4 h-100 d-flex flex-column justify-content-between text-center">
                    <div>
                        <div className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded" style={{ width: '44px', height: '44px', background: 'var(--st-warning-container)', color: 'var(--st-on-warning-container)' }}>
                            <i className="fas fa-bell fs-5" aria-hidden="true"></i>
                        </div>
                        <h4 className="st-headline h5 text-white mb-2">More Coming Soon</h4>
                        <p className="small mb-4" style={{ color: 'var(--st-muted)' }}>
                            We're constantly building new tracks and labs. Join the waitlist to get notified first.
                        </p>
                    </div>

                    <div className="mt-auto">
                        {status === 'success' ? (
                            <div className="alert alert-success py-2 mb-0 border-0 bg-success bg-opacity-25 text-success small">
                                <i className="fas fa-check-circle me-2" aria-hidden="true"></i> You're on the list!
                            </div>
                        ) : (
                            <form onSubmit={handleNotifySubmit}>
                                <div className="input-group input-group-sm mb-1">
                                    <input
                                        type="email"
                                        className={`form-control ${(status === 'validation_error' || status === 'server_error') ? 'is-invalid' : ''} bg-dark text-white border-secondary`}
                                        placeholder="Your email address"
                                        value={email}
                                        onChange={(e) => {
                                            setEmail(e.target.value);
                                            if (status === 'validation_error' || status === 'server_error') setStatus('');
                                        }}
                                        disabled={status === 'submitting'}
                                        required
                                    />
                                    <button
                                        type="submit"
                                        className="btn st-btn-primary rounded-0 rounded-end px-3"
                                        disabled={status === 'submitting'}
                                    >
                                        {status === 'submitting' ? <i className="fas fa-spinner fa-spin"></i> : 'Notify Me'}
                                    </button>
                                </div>
                                {status === 'validation_error' && <small className="text-danger d-block text-start mt-1">Please enter a valid email.</small>}
                                {status === 'server_error' && <small className="text-danger d-block text-start mt-1">{errorMessage}</small>}
                            </form>
                        )}
                    </div>
                </article>
            </div>
        );
    }

    return (
        <div className="col-lg-4 col-md-6">
            <article className="st-card st-card-hover p-4 h-100 d-flex flex-column justify-content-between">
                <div>
                    <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
                        <span
                            className="d-inline-flex align-items-center justify-content-center rounded"
                            style={{ width: '40px', height: '40px', backgroundColor: 'var(--st-surface)', color: 'var(--st-secondary)' }}
                        >
                            <i className={`${course.icon || 'fas fa-code'} fs-5`} aria-hidden="true"></i>
                        </span>
                        <div className="d-flex flex-wrap gap-1 justify-content-end">
                            {course.badge && (
                                <span className="badge rounded-pill" style={{ backgroundColor: 'var(--st-primary)', color: 'var(--st-on-primary)', fontSize: '0.7rem' }}>
                                    {course.badge}
                                </span>
                            )}
                            {course.level && (
                                <span className={`badge rounded-pill px-2 py-1 ${getLevelBadgeClass(course.level)}`} style={{ fontSize: '0.72rem' }}>
                                    {course.level}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="st-mono small mb-1" style={{ color: 'var(--st-secondary)', fontSize: '0.76rem' }}>
                        {course.category_label || course.category || 'Academy'}
                    </div>
                    <h4 className="st-headline h5 text-white mb-2">{course.title}</h4>
                    <p className="small mb-3" style={{ color: 'var(--st-muted)', lineHeight: 1.55 }}>
                        {course.description}
                    </p>
                </div>

                <footer className="pt-3 d-flex align-items-center justify-content-between gap-2" style={{ borderTop: '1px solid var(--st-border)' }}>
                    <span className="st-mono small" style={{ color: 'var(--st-muted)', fontSize: '0.76rem' }}>
                        {course.xp_reward ? `+${course.xp_reward} XP` : getXpReward(course.level)}
                    </span>

                    {isEnrolled ? (
                        <Link
                            to={`/learn/${course.id}`}
                            className="btn btn-sm rounded-pill px-3 py-1 fw-semibold st-badge-beginner text-decoration-none"
                            aria-label={`Continue learning ${course.title}`}
                        >
                            CONTINUE
                        </Link>
                    ) : (
                        <button
                            type="button"
                            onClick={() => onEnroll(course.id)}
                            className="btn btn-sm st-btn-primary px-3 py-1"
                            style={{ fontSize: '0.78rem' }}
                            aria-label={`Enroll in ${course.title}`}
                        >
                            START
                        </button>
                    )}
                </footer>
            </article>
        </div>
    );
};

export default CourseCard;
