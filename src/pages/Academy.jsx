import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabaseClient';
import { enrollUser, getUserEnrollments } from '../lib/enrollmentService';
import AOS from 'aos';
import CourseCard from '../components/CourseCard';
import { coursesData } from '../data/courses';
import { useAuth } from '../lib/AuthContext';

const Academy = () => {
    const { user, loading: authLoading } = useAuth();
    const [courses, setCourses] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [levelFilter, setLevelFilter] = useState('all');
    const [sortOrder, setSortOrder] = useState('asc');
    const [loading, setLoading] = useState(true);
    const [enrolledCourseIds, setEnrolledCourseIds] = useState([]);
    const [enrollFeedback, setEnrollFeedback] = useState(null);

    const navigate = useNavigate();

    useEffect(() => {
        AOS.refresh();

        const fetchCourses = async () => {
            let fetchedCourses = [];
            try {
                const { data: dbCoursesData, error: coursesError } = await supabase
                    .from('courses')
                    .select('*');

                if (!coursesError && dbCoursesData && dbCoursesData.length > 0) {
                    fetchedCourses = dbCoursesData;
                } else {
                    fetchedCourses = coursesData;
                }
            } catch {
                fetchedCourses = coursesData;
            }
            setCourses(fetchedCourses);
            setLoading(false);
        };

        fetchCourses();
    }, []);

    useEffect(() => {
        const fetchEnrollments = async () => {
            if (authLoading) return;

            if (user) {
                try {
                    const { data: enrollmentIds } = await getUserEnrollments(user.id);
                    setEnrolledCourseIds(enrollmentIds || []);
                } catch (err) {
                    console.error('Failed to load enrollments:', err);
                }
            }
            setLoading(false);
        };

        fetchEnrollments();
    }, [user, authLoading]);

    const handleEnroll = async (courseId) => {
        if (!user) {
            navigate('/login');
            return;
        }

        const { error } = await enrollUser(courseId, user.id);
        if (error) {
            console.error('Enrollment failed:', error.message);
            setEnrollFeedback({ type: 'error', message: 'Failed to enroll. Please try again.' });
        } else {
            setEnrolledCourseIds(prev => [...prev, courseId]);
            setEnrollFeedback({ type: 'success', message: 'Enrolled! Click "CONTINUE" on the card to launch your lessons.' });
        }
        setTimeout(() => setEnrollFeedback(null), 4000);
    };

    const filteredCourses = useMemo(() => {
        let result = courses.filter(course => course.is_visible !== false);

        if (categoryFilter !== 'all') {
            result = result.filter(course => course.category === categoryFilter);
        }

        if (levelFilter !== 'all') {
            result = result.filter(course => {
                const lvl = (course.level || '').toLowerCase();
                if (levelFilter === 'Expert') return lvl === 'expert' || lvl === 'advanced';
                return lvl === levelFilter.toLowerCase();
            });
        }

        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(course =>
                course.title.toLowerCase().includes(query) ||
                (course.description && course.description.toLowerCase().includes(query))
            );
        }

        result = [...result].sort((a, b) => (
            sortOrder === 'asc'
                ? a.title.localeCompare(b.title)
                : b.title.localeCompare(a.title)
        ));

        return result;
    }, [courses, searchQuery, categoryFilter, levelFilter, sortOrder]);

    const isGroupedView = categoryFilter === 'all' && levelFilter === 'all' && !searchQuery;
    const categories = [...new Set(courses.filter(c => c.is_visible !== false).map(c => c.category || 'other'))];

    const featuredCourse = useMemo(() => {
        const visible = courses.filter(c => c.is_visible !== false && !c.isPlaceholder && !c.is_placeholder);
        return visible.find(c => c.id === 'python') || visible.find(c => c.id === 'html') || visible[0] || null;
    }, [courses]);

    const getCategoryLabel = (catCode) => {
        const found = courses.find(c => c.category === catCode);
        return found ? (found.category_label || found.categoryLabel || catCode) : catCode;
    };

    const categoryIcons = {
        'web-development': 'fas fa-code',
        'data-management': 'fas fa-database',
        'os-networking': 'fas fa-server',
        'cybersecurity': 'fas fa-shield-alt',
        'emerging-specialized': 'fas fa-rocket',
        'other-upcoming': 'fas fa-book-open'
    };

    return (
        <main className="st-page">
            <Helmet>
                <title>Course Catalog | PcCharm™</title>
                <meta name="description" content="Browse 20+ courses in AI, Cybersecurity, Web Dev, Cloud, and more. Beginner to advanced." />
                <link rel="canonical" href="https://pccharm.vercel.app/academy" />
            </Helmet>

            {/* Stitch Catalog Workspace */}
            <section id="course-catalog" style={{ paddingTop: '108px', paddingBottom: '64px', minHeight: '720px' }}>
                <div className="container">
                    {/* Catalog Header & Search */}
                    <div className="row align-items-end justify-content-between g-3 mb-4">
                        <div className="col-lg-7">
                            <div className="d-flex align-items-center gap-2 mb-2">
                                <img src="/icon.webp" alt="PcCharm" width="28" height="31" style={{ width: '28px', height: '31px' }} />
                                <span className="st-mono small text-uppercase" style={{ color: 'var(--st-secondary)', letterSpacing: '1.5px' }}>PcCharm™ Academy</span>
                            </div>
                            <h1 className="st-headline display-6 fw-bold text-white mb-1">Course Catalog</h1>
                            <p className="mb-0" style={{ color: 'var(--st-muted)', maxWidth: '58ch' }}>
                                Browse all available courses, structured lessons, and assessments.
                            </p>
                        </div>

                        <div className="col-lg-4">
                            <div className="position-relative">
                                <i className="fas fa-search position-absolute top-50 start-0 translate-middle-y ms-3" style={{ color: 'var(--st-muted)', fontSize: '0.85rem' }} aria-hidden="true"></i>
                                <input
                                    type="search"
                                    id="catalog-search"
                                    className="form-control rounded-pill ps-5 pe-4 py-2 text-white"
                                    style={{ backgroundColor: 'var(--st-surface-low)', border: '1px solid var(--st-border)' }}
                                    placeholder="Search Python, SQL, Security..."
                                    aria-label="Search courses"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Enrollment Feedback Banner */}
                    {enrollFeedback && (
                        <div className={`alert ${enrollFeedback.type === 'success' ? 'alert-success' : 'alert-danger'} d-flex align-items-center justify-content-between mb-4`} role="alert">
                            <span>
                                <i className={`fas ${enrollFeedback.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'} me-2`} aria-hidden="true"></i>
                                {enrollFeedback.message}
                            </span>
                            <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={() => setEnrollFeedback(null)}></button>
                        </div>
                    )}

                    {/* Featured Track Banner */}
                    {featuredCourse && (
                        <div className="st-card p-4 mb-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-4">
                            <div className="d-flex flex-column gap-2" style={{ maxWidth: '68ch' }}>
                                <div className="d-flex flex-wrap align-items-center gap-2">
                                    <span className="badge rounded-pill px-3 py-1 d-inline-flex align-items-center gap-1" style={{ backgroundColor: 'var(--st-primary)', color: 'var(--st-on-primary)' }}>
                                        <i className="fas fa-fire" aria-hidden="true"></i> FEATURED TRACK
                                    </span>
                                    {featuredCourse.level && (
                                        <span className="badge rounded-pill px-2.5 py-1 st-badge-intermediate">
                                            {featuredCourse.level}
                                        </span>
                                    )}
                                    <span className="st-mono small" style={{ color: 'var(--st-muted)' }}>
                                        {getCategoryLabel(featuredCourse.category)}
                                    </span>
                                </div>
                                <h2 className="st-headline h3 fw-bold text-white mb-0">{featuredCourse.title}</h2>
                                <p className="mb-0 small" style={{ color: 'var(--st-muted)', lineHeight: 1.6 }}>
                                    {featuredCourse.description}
                                </p>
                            </div>

                            <div className="d-flex flex-wrap align-items-center gap-3 flex-shrink-0">
                                <span className="badge rounded-pill px-3 py-2 st-mono" style={{ backgroundColor: 'var(--st-warning-container)', color: 'var(--st-on-warning-container)' }}>
                                    +150 XP
                                </span>
                                {enrolledCourseIds.includes(featuredCourse.id) ? (
                                    <Link to={`/learn/${featuredCourse.id}`} className="btn st-btn-primary px-4 py-2 d-inline-flex align-items-center gap-2">
                                        <i className="fas fa-play" aria-hidden="true"></i>
                                        <span>RESUME TRACK</span>
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => handleEnroll(featuredCourse.id)}
                                        className="btn st-btn-primary px-4 py-2 d-inline-flex align-items-center gap-2"
                                    >
                                        <i className="fas fa-play" aria-hidden="true"></i>
                                        <span>START LAB TRACK</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Filter Controls: Track Tabs + Skill Level Chips + Sort */}
                    <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3 mb-4">
                        <div className="st-pill-tab-group" role="group" aria-label="Filter by category">
                            <button
                                type="button"
                                className={`st-pill-tab ${categoryFilter === 'all' ? 'active' : ''}`}
                                onClick={() => setCategoryFilter('all')}
                            >
                                All Tracks
                            </button>
                            {categories.map(cat => (
                                <button
                                    key={cat}
                                    type="button"
                                    className={`st-pill-tab ${categoryFilter === cat ? 'active' : ''}`}
                                    onClick={() => setCategoryFilter(cat)}
                                >
                                    {getCategoryLabel(cat)}
                                </button>
                            ))}
                        </div>

                        <div className="d-flex flex-wrap align-items-center justify-content-between justify-content-xl-end gap-2">
                            <div className="d-flex flex-wrap align-items-center gap-1" role="group" aria-label="Filter by skill level">
                                {['all', 'Beginner', 'Intermediate', 'Expert'].map(lvl => (
                                    <button
                                        key={lvl}
                                        type="button"
                                        className={`st-level-chip ${levelFilter === lvl ? 'active' : ''}`}
                                        onClick={() => setLevelFilter(lvl)}
                                    >
                                        {lvl === 'all' ? 'All Levels' : lvl}
                                    </button>
                                ))}
                            </div>

                            <div className="btn-group btn-group-sm ms-1" role="group" aria-label="Sort courses">
                                <button
                                    type="button"
                                    className={`btn ${sortOrder === 'asc' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary text-light'}`}
                                    onClick={() => setSortOrder('asc')}
                                >
                                    A–Z
                                </button>
                                <button
                                    type="button"
                                    className={`btn ${sortOrder === 'desc' ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary text-light'}`}
                                    onClick={() => setSortOrder('desc')}
                                >
                                    Z–A
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <small className="st-mono" style={{ color: 'var(--st-muted)' }}>
                            Showing <strong className="text-white">{filteredCourses.length}</strong> {filteredCourses.length === 1 ? 'course' : 'courses'}
                        </small>
                        {user && (
                            <Link to="/dashboard" className="small text-decoration-none" style={{ color: 'var(--st-secondary)' }}>
                                Go to My Dashboard <i className="fas fa-arrow-right ms-1" aria-hidden="true"></i>
                            </Link>
                        )}
                    </div>

                    {loading ? (
                        <div className="text-center py-5"><div className="loader"></div></div>
                    ) : filteredCourses.length === 0 ? (
                        <div className="st-card text-center p-5">
                            <p className="lead mb-3" style={{ color: 'var(--st-primary)' }}>No courses match your current search or filter criteria.</p>
                            <button
                                type="button"
                                className="btn btn-sm st-btn-secondary px-4 py-2"
                                onClick={() => { setSearchQuery(''); setCategoryFilter('all'); setLevelFilter('all'); }}
                            >
                                Reset Filters
                            </button>
                        </div>
                    ) : isGroupedView ? (
                        categories.map(category => {
                            const categoryCourses = filteredCourses.filter(c => (c.category || 'other') === category);
                            if (categoryCourses.length === 0) return null;

                            return (
                                <div key={category} className="mb-5">
                                    <h3 className="st-headline h5 mb-3 d-flex align-items-center gap-2 text-white">
                                        <i className={`${categoryIcons[category] || 'fas fa-folder'} fa-fw`} style={{ color: 'var(--st-secondary)' }} aria-hidden="true"></i>
                                        <span>{getCategoryLabel(category)}</span>
                                    </h3>
                                    <div className="row g-4">
                                        {categoryCourses.map((course, index) => (
                                            <CourseCard
                                                key={course.id}
                                                course={course}
                                                index={index}
                                                isEnrolled={enrolledCourseIds.includes(course.id)}
                                                onEnroll={handleEnroll}
                                            />
                                        ))}
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        <div className="row g-4">
                            {filteredCourses.map((course, index) => (
                                <CourseCard
                                    key={course.id}
                                    course={course}
                                    index={index}
                                    isEnrolled={enrolledCourseIds.includes(course.id)}
                                    onEnroll={handleEnroll}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* How It Works Section */}
            <section id="how-it-works" className="py-5 deferred-section" style={{ backgroundColor: 'var(--st-surface-dim)', borderTop: '1px solid var(--st-border)' }}>
                <div className="container">
                    <h2 className="st-headline text-center mb-5 text-white">The PcCharm Academy Method</h2>
                    <div className="row g-4 justify-content-center">
                        <div className="col-md-6 col-lg-3">
                            <div className="st-card p-4 h-100 text-center">
                                <i className="fas fa-chalkboard-teacher feature-icon mb-3" aria-hidden="true"></i>
                                <h3 className="h5 text-white">Expert Mentorship</h3>
                                <p className="small mb-0" style={{ color: 'var(--st-muted)' }}>Learn from industry veterans with real-world experience and personalized guidance.</p>
                            </div>
                        </div>
                        <div className="col-md-6 col-lg-3">
                            <div className="st-card p-4 h-100 text-center">
                                <i className="fas fa-laptop-code feature-icon mb-3" aria-hidden="true"></i>
                                <h3 className="h5 text-white">Hands-On Projects</h3>
                                <p className="small mb-0" style={{ color: 'var(--st-muted)' }}>Build a portfolio of real-world projects that showcase your skills to employers.</p>
                            </div>
                        </div>
                        <div className="col-md-6 col-lg-3">
                            <div className="st-card p-4 h-100 text-center">
                                <i className="fas fa-users feature-icon mb-3" aria-hidden="true"></i>
                                <h3 className="h5 text-white">Supportive Community</h3>
                                <p className="small mb-0" style={{ color: 'var(--st-muted)' }}>Collaborate with peers, participate in coding challenges, and grow together.</p>
                            </div>
                        </div>
                        <div className="col-md-6 col-lg-3">
                            <div className="st-card p-4 h-100 text-center">
                                <i className="fas fa-briefcase feature-icon mb-3" aria-hidden="true"></i>
                                <h3 className="h5 text-white">Career Services</h3>
                                <p className="small mb-0" style={{ color: 'var(--st-muted)' }}>Get support with portfolio reviews, interview prep, and career pathways.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section id="cta" className="cta-section deferred-section">
                <div className="container">
                    <div className="cta-content">
                        <h2 className="st-headline mb-4">Ready to Launch Your Tech Career?</h2>
                        <p className="mb-4 lead">Explore our programs and take the first step toward becoming a confident engineer.</p>
                        <a href="#course-catalog" className="btn st-btn-primary px-5 py-3">Explore Courses &amp; Enroll</a>
                    </div>
                </div>
            </section>
        </main>
    );
};

export default Academy;
