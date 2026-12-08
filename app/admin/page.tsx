'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Look,
  contemporaryCategoryEdits,
  resortDestinationEdits,
  bridalFestiveEdits,
} from '@/lib/looks-data';
import { useLooks } from '@/lib/use-looks';
import { useSiteData } from '@/lib/use-site-data';
import {
  ServiceItem,
  AudienceItem,
  JournalArticle,
  TestimonialItem,
  TransformationItem,
} from '@/lib/site-data';

type TabType =
  | 'hero'
  | 'categories'
  | 'transformations'
  | 'services'
  | 'lookbook'
  | 'about'
  | 'meet'
  | 'testimonials'
  | 'articles'
  | 'audiences'
  | 'contact'
  | 'cta'
  | 'backups'
  | 'versions'
  | 'audit';

const ALL_CURATED_CATEGORIES: { groupTitle: string; items: Look[] }[] = [
  { groupTitle: 'Contemporary Dressing', items: contemporaryCategoryEdits },
  { groupTitle: 'Resort & Destination Wear', items: resortDestinationEdits },
  { groupTitle: 'Bridal, Festive & Beyond', items: bridalFestiveEdits },
];

const EMPTY_LOOK: Omit<Look, 'id' | 'num'> = {
  title: '',
  category: '',
  tag: 'WESTERN',
  concept: '',
  fabric: '',
  story: '',
  occasion: '',
  image: '',
  images: [],
};

const EMPTY_SERVICE: Omit<ServiceItem, 'id' | 'num'> = {
  category: '',
  name: '',
  desc: '',
  image: '',
  summary: '',
  points: [],
};

const EMPTY_AUDIENCE: Omit<AudienceItem, 'id'> = {
  title: '',
  keyword: '',
  desc: '',
  image: '',
  slug: '',
};

const EMPTY_ARTICLE: Omit<JournalArticle, 'id' | 'num'> = {
  title: '',
  category: '',
  image: '',
  excerpt: '',
};

const EMPTY_TESTIMONIAL: Omit<TestimonialItem, 'id'> = {
  name: '',
  role: '',
  location: '',
  text: '',
  avatar: '',
};

const EMPTY_TRANSFORMATION: Omit<TransformationItem, 'id'> = {
  client: '',
  demographic: '',
  concept: '',
  beforeImg: '',
  afterImg: '',
  beforeStory: '',
  afterStory: '',
  review: {
    rating: 5,
    quote: '',
    author: '',
    location: '',
  },
};

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('hero');
  const [searchQuery, setSearchQuery] = useState('');

  // Custom Hooks
  const { looks, addLook, updateLook, upsertLook, deleteLook } = useLooks();
  const {
    hero,
    updateHero,
    about,
    updateAbout,
    meet,
    updateMeet,
    contact,
    updateContact,
    testimonials,
    addTestimonial,
    updateTestimonial,
    deleteTestimonial,
    services,
    addService,
    updateService,
    deleteService,
    audiences,
    addAudience,
    updateAudience,
    deleteAudience,
    articles,
    addArticle,
    updateArticle,
    deleteArticle,
    transformations,
    addTransformation,
    updateTransformation,
    deleteTransformation,
    ctaBanner,
    updateCtaBanner,
    resetAllSiteData,
  } = useSiteData();

  // Mode states
  const [view, setView] = useState<'list' | 'add' | 'edit'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resetModal, setResetModal] = useState(false);

  // Sync & Toast states
  const [syncState, setSyncState] = useState<{
    status: 'idle' | 'saving' | 'saved' | 'error';
    message: string;
  }>({ status: 'idle', message: '' });

  // Form States for CRUD items
  const [lookForm, setLookForm] = useState<Omit<Look, 'id' | 'num'>>(EMPTY_LOOK);
  const [categoryEditForm, setCategoryEditForm] = useState<Look | null>(null);
  const [serviceForm, setServiceForm] =
    useState<Omit<ServiceItem, 'id' | 'num'>>(EMPTY_SERVICE);
  const [audienceForm, setAudienceForm] =
    useState<Omit<AudienceItem, 'id'>>(EMPTY_AUDIENCE);
  const [articleForm, setArticleForm] =
    useState<Omit<JournalArticle, 'id' | 'num'>>(EMPTY_ARTICLE);
  const [testimonialForm, setTestimonialForm] =
    useState<Omit<TestimonialItem, 'id'>>(EMPTY_TESTIMONIAL);
  const [transformationForm, setTransformationForm] =
    useState<Omit<TransformationItem, 'id'>>(EMPTY_TRANSFORMATION);

  // Section level forms
  const [tempHero, setTempHero] = useState(hero);
  const [tempAbout, setTempAbout] = useState(about);
  const [tempMeet, setTempMeet] = useState(meet);
  const [tempContact, setTempContact] = useState(contact);
  const [tempCta, setTempCta] = useState(ctaBanner);

  useEffect(() => {
    const stored = sessionStorage.getItem('swj_admin');
    if (stored === 'true') setAuthed(true);
  }, []);

  useEffect(() => {
    setTempHero(hero);
  }, [hero]);
  useEffect(() => {
    setTempAbout(about);
  }, [about]);
  useEffect(() => {
    setTempMeet(meet);
  }, [meet]);
  useEffect(() => {
    setTempContact(contact);
  }, [contact]);
  useEffect(() => {
    setTempCta(ctaBanner);
  }, [ctaBanner]);

  // Listen to real cloud sync events from useSiteData & useLooks
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail) return;
      setSyncState({ status: detail.state, message: detail.message });
      if (detail.state === 'saved') {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          setSyncState({ status: 'idle', message: '' });
        }, 3500);
      }
    };
    window.addEventListener('swj-sync-status', handler);
    return () => {
      window.removeEventListener('swj-sync-status', handler);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const [dbStatus, setDbStatus] = useState<{
    connected?: boolean;
    message?: string;
    version?: number;
  } | null>(null);

  useEffect(() => {
    fetch('/api/site-data')
      .then((res) => res.json())
      .then((json) => {
        if (json?.connected) {
          setDbStatus({
            connected: true,
            version: json.version,
            message: 'MongoDB Atlas connected & syncing globally',
          });
        } else {
          setDbStatus({
            connected: false,
            message:
              json?.error ||
              'Database unreachable — changes save locally in this browser',
          });
        }
      })
      .catch(() => {
        setDbStatus({
          connected: false,
          message: 'Unable to reach sync API',
        });
      });
  }, []);

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const cleanPass = password.trim().toLowerCase();
    if (
      cleanPass === 'jennifer' ||
      cleanPass === 'jennifer2026' ||
      cleanPass === 'jennifer2024' ||
      cleanPass === 'jennifer123' ||
      cleanPass === 'stylewithj2024'
    ) {
      sessionStorage.setItem('swj_admin', 'true');
      setAuthed(true);
      setAuthError('');
    } else {
      setAuthError('Incorrect password. Please try again.');
    }
  }

  function handleLogout() {
    sessionStorage.removeItem('swj_admin');
    setAuthed(false);
    setPassword('');
  }

  // ── DATA PROTECTION, BACKUP & VERSION STATES ──
  const [backups, setBackups] = useState<any[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupStatus, setBackupStatus] = useState<any>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionFilter, setVersionFilter] = useState('all_sections');
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);

  const [restoreModalData, setRestoreModalData] = useState<any | null>(null);
  const [confirmRestoreInput, setConfirmRestoreInput] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [adminNotice, setAdminNotice] = useState<{
    msg: string;
    isError?: boolean;
  } | null>(null);

  const showNotice = (msg: string, isError = false) => {
    setAdminNotice({ msg, isError });
    setTimeout(() => setAdminNotice(null), 5000);
  };

  const loadBackups = async () => {
    setBackupsLoading(true);
    try {
      const res = await fetch('/api/admin/backups');
      const json = await res.json();
      if (json.success) {
        setBackups(json.backups || []);
        setBackupStatus({
          lastBackup: json.lastBackup,
          frequency: json.frequency,
          status: json.status,
        });
      }
    } catch {
      showNotice('Failed to fetch backup status', true);
    } finally {
      setBackupsLoading(false);
    }
  };

  const handleCreateBackup = async () => {
    setIsBackingUp(true);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminUser: 'Jennifer (Admin)', type: 'manual' }),
      });
      const json = await res.json();
      if (json.success) {
        showNotice(
          `✓ Backup created (${Math.round((json.sizeBytes || 0) / 1024)} KB) — Verified`
        );
        loadBackups();
      } else {
        showNotice(json.error || 'Backup creation failed', true);
      }
    } catch {
      showNotice('Error creating backup snapshot', true);
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleExecuteRestore = async () => {
    if (!restoreModalData) return;
    if (confirmRestoreInput !== 'CONFIRM_RESTORE') {
      return;
    }
    setIsRestoring(true);
    try {
      const res = await fetch('/api/admin/backups/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          backupId: restoreModalData.backupId,
          confirmation: 'CONFIRM_RESTORE',
          adminUser: 'Jennifer (Admin)',
        }),
      });
      const json = await res.json();
      if (json.success) {
        showNotice(
          `✓ Database restored. Safety backup preserved: ${json.safetySnapshotId}`
        );
        setRestoreModalData(null);
        setConfirmRestoreInput('');
        loadBackups();
        setTimeout(() => window.location.reload(), 1200);
      } else {
        showNotice(json.error || 'Restore failed', true);
      }
    } catch {
      showNotice('Error during database restore', true);
    } finally {
      setIsRestoring(false);
    }
  };

  const loadVersions = async (sec?: string) => {
    setVersionsLoading(true);
    try {
      const q = sec && sec !== 'all_sections' ? `?section=${sec}` : '';
      const res = await fetch(`/api/admin/versions${q}`);
      const json = await res.json();
      if (json.success) {
        setVersions(json.versions || []);
      }
    } catch {
      showNotice('Failed to fetch version history', true);
    } finally {
      setVersionsLoading(false);
    }
  };

  const handleRollbackVersion = async (
    versionId: string,
    sectionKey: string
  ) => {
    if (
      !confirm(
        `Restore section "${sectionKey}" to this previous version? A safety snapshot is automatically captured before rolling back.`
      )
    )
      return;
    try {
      const res = await fetch('/api/admin/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ versionId, adminUser: 'Jennifer (Admin)' }),
      });
      const json = await res.json();
      if (json.success) {
        showNotice(`✓ Section "${sectionKey}" rolled back successfully`);
        loadVersions(versionFilter);
        setTimeout(() => window.location.reload(), 1200);
      } else {
        showNotice(json.error || 'Rollback failed', true);
      }
    } catch {
      showNotice('Error rolling back version', true);
    }
  };

  const loadAuditLogs = async () => {
    setAuditLogsLoading(true);
    try {
      const res = await fetch('/api/admin/audit-logs');
      const json = await res.json();
      if (json.success) {
        setAuditLogs(json.logs || []);
      }
    } catch {
      showNotice('Failed to fetch audit logs', true);
    } finally {
      setAuditLogsLoading(false);
    }
  };

  useEffect(() => {
    if (!authed) return;
    if (activeTab === 'backups') loadBackups();
    if (activeTab === 'versions') loadVersions(versionFilter);
    if (activeTab === 'audit') loadAuditLogs();
  }, [activeTab, versionFilter, authed]);

  // Organized Sidebar Groups
  const navGroups: {
    heading: string;
    items: { id: TabType; label: string; icon: string; count?: number }[];
  }[] = useMemo(
    () => [
      {
        heading: 'Website Sections',
        items: [
          { id: 'hero', label: 'Hero & Intro', icon: '✦' },
          { id: 'about', label: 'About Story', icon: '◎' },
          { id: 'meet', label: 'Meet Jennifer', icon: '◇' },
          { id: 'contact', label: 'Studio & Contact', icon: '⌖' },
          { id: 'cta', label: 'Booking Banner', icon: '◈' },
        ],
      },
      {
        heading: 'Portfolios & Content',
        items: [
          { id: 'categories', label: 'Categories Page', icon: '⊞', count: 9 },
          {
            id: 'services',
            label: 'Services',
            icon: '✧',
            count: services.length,
          },
          {
            id: 'transformations',
            label: 'Transformations',
            icon: '⇄',
            count: transformations.length,
          },
          {
            id: 'lookbook',
            label: 'Lookbook Gallery',
            icon: '▣',
            count: looks.length,
          },
          {
            id: 'articles',
            label: 'Journal / Blog',
            icon: '✎',
            count: articles.length,
          },
          {
            id: 'testimonials',
            label: 'Client Reviews',
            icon: '❝',
            count: testimonials.length,
          },
          {
            id: 'audiences',
            label: 'Clientele',
            icon: '❖',
            count: audiences.length,
          },
        ],
      },
      {
        heading: 'Protection & Recovery',
        items: [
          {
            id: 'backups',
            label: 'Backups & Recovery',
            icon: '⛨',
            count: backups.length || undefined,
          },
          {
            id: 'versions',
            label: 'Version History',
            icon: '↺',
            count: versions.length || undefined,
          },
          { id: 'audit', label: 'Audit Trail', icon: '≡' },
        ],
      },
    ],
    [
      services.length,
      transformations.length,
      looks.length,
      articles.length,
      testimonials.length,
      audiences.length,
      backups.length,
      versions.length,
    ]
  );

  // Filtered lists for search
  const q = searchQuery.trim().toLowerCase();
  const filteredServices = useMemo(
    () =>
      q
        ? services.filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.category.toLowerCase().includes(q) ||
              s.desc.toLowerCase().includes(q)
          )
        : services,
    [services, q]
  );
  const filteredTransformations = useMemo(
    () =>
      q
        ? transformations.filter(
            (t) =>
              t.client.toLowerCase().includes(q) ||
              t.concept.toLowerCase().includes(q) ||
              t.demographic.toLowerCase().includes(q)
          )
        : transformations,
    [transformations, q]
  );
  const filteredLooks = useMemo(
    () =>
      q
        ? looks.filter(
            (l) =>
              l.title.toLowerCase().includes(q) ||
              l.category.toLowerCase().includes(q) ||
              l.tag.toLowerCase().includes(q)
          )
        : looks,
    [looks, q]
  );
  const filteredArticles = useMemo(
    () =>
      q
        ? articles.filter(
            (a) =>
              a.title.toLowerCase().includes(q) ||
              a.category.toLowerCase().includes(q)
          )
        : articles,
    [articles, q]
  );
  const filteredTestimonials = useMemo(
    () =>
      q
        ? testimonials.filter(
            (t) =>
              t.name.toLowerCase().includes(q) ||
              t.role.toLowerCase().includes(q) ||
              t.text.toLowerCase().includes(q)
          )
        : testimonials,
    [testimonials, q]
  );

  const selectTab = (tab: TabType) => {
    setActiveTab(tab);
    setView('list');
    setSearchQuery('');
  };

  // ── LOGIN GATE ──
  if (!authed) {
    return (
      <div className="min-h-screen bg-[#F5F3EE] text-[#1A1A1A] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-black/10 p-7 sm:p-10 rounded-md shadow-[0_24px_60px_rgba(0,0,0,0.06)] flex flex-col gap-6">
          <div className="text-center flex flex-col items-center gap-2">
            <span className="px-3 py-1 bg-[#1A1A1A] text-white font-mono text-[8.5px] tracking-[0.35em] uppercase rounded-xs">
              STYLE WITH J · STUDIO
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-light text-[#1A1A1A] mt-2">
              Atelier Admin
            </h1>
            <p className="font-sans text-xs text-black/60 leading-relaxed max-w-xs">
              Manage website sections, categories, imagery, transformations, and verified cloud backups.
            </p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[8.5px] tracking-[0.2em] uppercase text-black/50 font-semibold">
                Studio Access Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setAuthError('');
                  }}
                  placeholder="Enter access password..."
                  className="w-full px-4 py-3 bg-[#FAF9F6] border border-black/15 font-mono text-xs text-[#1A1A1A] placeholder:text-black/35 rounded-xs outline-none focus:border-black transition-colors"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] uppercase tracking-wider text-black/45 hover:text-black cursor-pointer"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {authError && (
              <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-xs text-[10px] font-mono text-red-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 bg-[#1A1A1A] text-white text-[10px] tracking-[0.25em] uppercase font-mono font-semibold hover:bg-black transition-colors rounded-xs shadow-sm cursor-pointer"
            >
              Unlock Atelier Studio →
            </button>
          </form>

          <div className="pt-4 border-t border-black/10 flex items-center justify-between text-[9.5px] font-mono text-black/45">
            <span>Protected by Version History</span>
            <Link href="/" className="hover:text-black transition-colors">
              ← Live Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── EDIT FORM FOR CURATED CATEGORY EDITS ──
  if (view === 'edit' && activeTab === 'categories' && categoryEditForm) {
    const galleryImgs =
      categoryEditForm.images && categoryEditForm.images.length > 0
        ? categoryEditForm.images
        : categoryEditForm.image
        ? [categoryEditForm.image]
        : [];

    return (
      <FormWrapper
        title={`Edit Category Card · ${categoryEditForm.title}`}
        onBack={() => setView('list')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const normalizedImages = (categoryEditForm.images || []).filter(Boolean);
            const primary = normalizedImages[0] || categoryEditForm.image;
            upsertLook({
              ...categoryEditForm,
              image: primary,
              images: normalizedImages.length > 0 ? normalizedImages : primary ? [primary] : [],
            });
            setView('list');
          }}
          className="flex flex-col gap-6 bg-white border border-black/10 p-6 sm:p-8 rounded-md shadow-xs"
        >
          <FormField
            label="Edit Title"
            value={categoryEditForm.title}
            onChange={(v) => setCategoryEditForm((p) => (p ? { ...p, title: v } : p))}
            required
          />

          <div className="flex flex-col gap-1.5">
            <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
              Description *
            </label>
            <textarea
              value={categoryEditForm.story}
              onChange={(e) =>
                setCategoryEditForm((p) => (p ? { ...p, story: e.target.value } : p))
              }
              rows={3}
              className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
              required
            />
          </div>

          {/* Multi-image Gallery Manager */}
          <MultiImageManager
            images={galleryImgs}
            onChange={(imgs) =>
              setCategoryEditForm((p) =>
                p ? { ...p, image: imgs[0] || '', images: imgs } : p
              )
            }
          />

          <SubmitButtons isAdd={false} onCancel={() => setView('list')} />
        </form>
      </FormWrapper>
    );
  }

  // ── ADD/EDIT FORM FOR LOOKBOOK ──
  if ((view === 'add' || view === 'edit') && activeTab === 'lookbook') {
    const galleryImgs =
      lookForm.images && lookForm.images.length > 0
        ? lookForm.images
        : lookForm.image
        ? [lookForm.image]
        : [];

    return (
      <FormWrapper
        title={view === 'add' ? 'Add New Lookbook Look' : 'Edit Lookbook Look'}
        onBack={() => setView('list')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const normalizedImages = (lookForm.images || []).filter(Boolean);
            const primary = lookForm.image || normalizedImages[0] || '';
            const payload = {
              ...lookForm,
              image: primary,
              images:
                normalizedImages.length > 0
                  ? normalizedImages
                  : primary
                  ? [primary]
                  : [],
            };
            if (view === 'add') addLook(payload);
            else if (editingId) updateLook(editingId, payload);
            setView('list');
          }}
          className="flex flex-col gap-6 bg-white border border-black/10 p-6 sm:p-8 rounded-md shadow-xs"
        >
          <MultiImageManager
            images={galleryImgs}
            onChange={(imgs) =>
              setLookForm((p) => ({
                ...p,
                image: imgs[0] || '',
                images: imgs,
              }))
            }
          />

          <FormField
            label="Look Title"
            value={lookForm.title}
            onChange={(v) => setLookForm((p) => ({ ...p, title: v }))}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Category Name"
              value={lookForm.category}
              onChange={(v) => setLookForm((p) => ({ ...p, category: v }))}
              placeholder="e.g. CONTEMPORARY WESTERN"
              required
            />
            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
                Filter Tag
              </label>
              <select
                value={lookForm.tag}
                onChange={(e) => setLookForm((p) => ({ ...p, tag: e.target.value }))}
                className="w-full px-4 py-2.5 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black"
              >
                <option>WESTERN</option>
                <option>EVENING</option>
                <option>RESORT</option>
                <option>BESPOKE</option>
                <option>BRIDAL</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Concept"
              value={lookForm.concept}
              onChange={(v) => setLookForm((p) => ({ ...p, concept: v }))}
              placeholder="e.g. Monochrome Fluidity"
              required
            />
            <FormField
              label="Fabric & Drape"
              value={lookForm.fabric}
              onChange={(v) => setLookForm((p) => ({ ...p, fabric: v }))}
              placeholder="e.g. Silk Crepe"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
              Story & Styling Notes *
            </label>
            <textarea
              value={lookForm.story}
              onChange={(e) => setLookForm((p) => ({ ...p, story: e.target.value }))}
              rows={4}
              className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
              required
            />
          </div>

          <FormField
            label="Occasion"
            value={lookForm.occasion}
            onChange={(v) => setLookForm((p) => ({ ...p, occasion: v }))}
            placeholder="e.g. Workwear & Evening Dinners"
            required
          />

          <SubmitButtons isAdd={view === 'add'} onCancel={() => setView('list')} />
        </form>
      </FormWrapper>
    );
  }

  // ── ADD/EDIT FORM FOR SERVICES ──
  if ((view === 'add' || view === 'edit') && activeTab === 'services') {
    return (
      <FormWrapper
        title={view === 'add' ? 'Add New Service' : 'Edit Service'}
        onBack={() => setView('list')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (view === 'add') addService(serviceForm);
            else if (editingId) updateService(editingId, serviceForm);
            setView('list');
          }}
          className="flex flex-col gap-6 bg-white border border-black/10 p-6 sm:p-8 rounded-md shadow-xs"
        >
          <ImageUploadField
            image={serviceForm.image}
            onImageChange={(img) => setServiceForm((p) => ({ ...p, image: img }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Service Name"
              value={serviceForm.name}
              onChange={(v) => setServiceForm((p) => ({ ...p, name: v }))}
              placeholder="e.g. Personal Styling"
              required
            />
            <FormField
              label="Category Badge"
              value={serviceForm.category}
              onChange={(v) => setServiceForm((p) => ({ ...p, category: v }))}
              placeholder="e.g. Style Discovery"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
              Brief Service Description (Card Overview) *
            </label>
            <textarea
              value={serviceForm.desc}
              onChange={(e) => setServiceForm((p) => ({ ...p, desc: e.target.value }))}
              rows={3}
              className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
              Full In-Depth Summary
            </label>
            <textarea
              value={serviceForm.summary || ''}
              onChange={(e) =>
                setServiceForm((p) => ({ ...p, summary: e.target.value }))
              }
              rows={3}
              className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
              Key Deliverables (one per line)
            </label>
            <textarea
              value={(serviceForm.points || []).join('\n')}
              onChange={(e) =>
                setServiceForm((p) => ({
                  ...p,
                  points: e.target.value.split('\n').filter(Boolean),
                }))
              }
              rows={4}
              placeholder="Silhouette Consultation&#10;Wardrobe Audit&#10;Color Palette Mapping"
              className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-mono text-[11px] text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
            />
          </div>

          <SubmitButtons isAdd={view === 'add'} onCancel={() => setView('list')} />
        </form>
      </FormWrapper>
    );
  }

  // ── ADD/EDIT FORM FOR TRANSFORMATIONS ──
  if ((view === 'add' || view === 'edit') && activeTab === 'transformations') {
    return (
      <FormWrapper
        title={
          view === 'add' ? 'Add Transformation Case Study' : 'Edit Transformation'
        }
        onBack={() => setView('list')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (view === 'add') addTransformation(transformationForm);
            else if (editingId) updateTransformation(editingId, transformationForm);
            setView('list');
          }}
          className="flex flex-col gap-6 bg-white border border-black/10 p-6 sm:p-8 rounded-md shadow-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Client Name"
              value={transformationForm.client}
              onChange={(v) =>
                setTransformationForm((p) => ({ ...p, client: v }))
              }
              placeholder="e.g. Ananya R."
              required
            />
            <FormField
              label="Demographic / Role"
              value={transformationForm.demographic}
              onChange={(v) =>
                setTransformationForm((p) => ({ ...p, demographic: v }))
              }
              placeholder="e.g. Tech Founder & Speaker"
              required
            />
          </div>

          <FormField
            label="Transformation Concept"
            value={transformationForm.concept}
            onChange={(v) =>
              setTransformationForm((p) => ({ ...p, concept: v }))
            }
            placeholder="e.g. Sartorial Authority to Quiet Luxury"
            required
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-[#FAF9F6] border border-black/10 rounded-xs">
            <div>
              <span className="font-mono text-[8.5px] uppercase tracking-wider text-black/60 font-bold block mb-2">
                1. BEFORE PHOTO
              </span>
              <ImageUploadField
                image={transformationForm.beforeImg}
                onImageChange={(img) =>
                  setTransformationForm((p) => ({ ...p, beforeImg: img }))
                }
              />
            </div>
            <div>
              <span className="font-mono text-[8.5px] uppercase tracking-wider text-black/60 font-bold block mb-2">
                2. AFTER PHOTO
              </span>
              <ImageUploadField
                image={transformationForm.afterImg}
                onImageChange={(img) =>
                  setTransformationForm((p) => ({ ...p, afterImg: img }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
                Before Storytelling *
              </label>
              <textarea
                value={transformationForm.beforeStory}
                onChange={(e) =>
                  setTransformationForm((p) => ({
                    ...p,
                    beforeStory: e.target.value,
                  }))
                }
                rows={4}
                className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
                After Storytelling *
              </label>
              <textarea
                value={transformationForm.afterStory}
                onChange={(e) =>
                  setTransformationForm((p) => ({
                    ...p,
                    afterStory: e.target.value,
                  }))
                }
                rows={4}
                className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-4 p-4 sm:p-5 bg-[#FAF9F6] border border-black/10 rounded-xs">
            <div className="flex items-center justify-between border-b border-black/10 pb-2">
              <span className="font-mono text-[8.5px] uppercase tracking-wider text-black/60 font-bold">
                CLIENT REVIEW QUOTE
              </span>
              <span className="text-amber-500 text-xs">
                {'★'.repeat(transformationForm.review?.rating || 5)}
              </span>
            </div>

            <textarea
              value={transformationForm.review?.quote || ''}
              onChange={(e) =>
                setTransformationForm((p) => ({
                  ...p,
                  review: {
                    ...(p.review || {
                      rating: 5,
                      quote: '',
                      author: '',
                      location: '',
                    }),
                    quote: e.target.value,
                  },
                }))
              }
              rows={3}
              placeholder="Quote from the client..."
              className="w-full px-4 py-3 border border-black/15 bg-white font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField
                label="Author Name"
                value={transformationForm.review?.author || ''}
                onChange={(v) =>
                  setTransformationForm((p) => ({
                    ...p,
                    review: {
                      ...(p.review || {
                        rating: 5,
                        quote: '',
                        author: '',
                        location: '',
                      }),
                      author: v,
                    },
                  }))
                }
                required
              />
              <FormField
                label="Location"
                value={transformationForm.review?.location || ''}
                onChange={(v) =>
                  setTransformationForm((p) => ({
                    ...p,
                    review: {
                      ...(p.review || {
                        rating: 5,
                        quote: '',
                        author: '',
                        location: '',
                      }),
                      location: v,
                    },
                  }))
                }
                required
              />
              <div className="flex flex-col gap-1.5">
                <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
                  Star Rating
                </label>
                <select
                  value={transformationForm.review?.rating || 5}
                  onChange={(e) =>
                    setTransformationForm((p) => ({
                      ...p,
                      review: {
                        ...(p.review || {
                          quote: '',
                          author: '',
                          location: '',
                          rating: 5,
                        }),
                        rating: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full px-4 py-2.5 border border-black/15 bg-white font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black"
                >
                  <option value={5}>★★★★★ (5 Stars)</option>
                  <option value={4}>★★★★☆ (4 Stars)</option>
                  <option value={3}>★★★☆☆ (3 Stars)</option>
                </select>
              </div>
            </div>
          </div>

          <SubmitButtons isAdd={view === 'add'} onCancel={() => setView('list')} />
        </form>
      </FormWrapper>
    );
  }

  // ── ADD/EDIT FORM FOR AUDIENCES (CLIENTELE) ──
  if ((view === 'add' || view === 'edit') && activeTab === 'audiences') {
    return (
      <FormWrapper
        title={
          view === 'add' ? 'Add Clientele Segment' : 'Edit Clientele Segment'
        }
        onBack={() => setView('list')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (view === 'add') addAudience(audienceForm);
            else if (editingId) updateAudience(editingId, audienceForm);
            setView('list');
          }}
          className="flex flex-col gap-6 bg-white border border-black/10 p-6 sm:p-8 rounded-md shadow-xs"
        >
          <ImageUploadField
            image={audienceForm.image}
            onImageChange={(img) =>
              setAudienceForm((p) => ({ ...p, image: img }))
            }
          />
          <FormField
            label="Keyword / Focus"
            value={audienceForm.keyword}
            onChange={(v) => setAudienceForm((p) => ({ ...p, keyword: v }))}
            required
          />
          <FormField
            label="Full Title Headline"
            value={audienceForm.title}
            onChange={(v) => setAudienceForm((p) => ({ ...p, title: v }))}
            required
          />
          <div className="flex flex-col gap-1.5">
            <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
              Segment Description *
            </label>
            <textarea
              value={audienceForm.desc}
              onChange={(e) =>
                setAudienceForm((p) => ({ ...p, desc: e.target.value }))
              }
              rows={3}
              className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
              required
            />
          </div>
          <FormField
            label="URL Slug"
            value={audienceForm.slug}
            onChange={(v) => setAudienceForm((p) => ({ ...p, slug: v }))}
            required
          />
          <SubmitButtons isAdd={view === 'add'} onCancel={() => setView('list')} />
        </form>
      </FormWrapper>
    );
  }

  // ── ADD/EDIT FORM FOR JOURNAL ARTICLES ──
  if ((view === 'add' || view === 'edit') && activeTab === 'articles') {
    return (
      <FormWrapper
        title={view === 'add' ? 'Add Journal Article' : 'Edit Journal Article'}
        onBack={() => setView('list')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (view === 'add') addArticle(articleForm);
            else if (editingId) updateArticle(editingId, articleForm);
            setView('list');
          }}
          className="flex flex-col gap-6 bg-white border border-black/10 p-6 sm:p-8 rounded-md shadow-xs"
        >
          <ImageUploadField
            image={articleForm.image}
            onImageChange={(img) =>
              setArticleForm((p) => ({ ...p, image: img }))
            }
          />
          <FormField
            label="Article Headline"
            value={articleForm.title}
            onChange={(v) => setArticleForm((p) => ({ ...p, title: v }))}
            required
          />
          <FormField
            label="Category Badge"
            value={articleForm.category}
            onChange={(v) => setArticleForm((p) => ({ ...p, category: v }))}
            required
          />
          <div className="flex flex-col gap-1.5">
            <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
              Excerpt / Summary *
            </label>
            <textarea
              value={articleForm.excerpt}
              onChange={(e) =>
                setArticleForm((p) => ({ ...p, excerpt: e.target.value }))
              }
              rows={4}
              className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
              required
            />
          </div>
          <SubmitButtons isAdd={view === 'add'} onCancel={() => setView('list')} />
        </form>
      </FormWrapper>
    );
  }

  // ── ADD/EDIT FORM FOR TESTIMONIALS ──
  if ((view === 'add' || view === 'edit') && activeTab === 'testimonials') {
    return (
      <FormWrapper
        title={view === 'add' ? 'Add Client Review' : 'Edit Client Review'}
        onBack={() => setView('list')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (view === 'add') addTestimonial(testimonialForm);
            else if (editingId) updateTestimonial(editingId, testimonialForm);
            setView('list');
          }}
          className="flex flex-col gap-6 bg-white border border-black/10 p-6 sm:p-8 rounded-md shadow-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              label="Client Name"
              value={testimonialForm.name}
              onChange={(v) =>
                setTestimonialForm((p) => ({ ...p, name: v }))
              }
              required
            />
            <FormField
              label="Client Role"
              value={testimonialForm.role}
              onChange={(v) =>
                setTestimonialForm((p) => ({ ...p, role: v }))
              }
              required
            />
            <FormField
              label="Location"
              value={testimonialForm.location}
              onChange={(v) =>
                setTestimonialForm((p) => ({ ...p, location: v }))
              }
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
              Testimonial Quote *
            </label>
            <textarea
              value={testimonialForm.text}
              onChange={(e) =>
                setTestimonialForm((p) => ({ ...p, text: e.target.value }))
              }
              rows={4}
              className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
              required
            />
          </div>
          <SubmitButtons isAdd={view === 'add'} onCancel={() => setView('list')} />
        </form>
      </FormWrapper>
    );
  }

  // ── MAIN STUDIO WORKSPACE (SIDEBAR + CONTENT AREA) ──
  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#1A1A1A] flex flex-col">
      {/* Top Studio Header */}
      <header className="h-16 border-b border-black/10 bg-white/95 backdrop-blur-xs sticky top-0 z-40 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-xs bg-[#1A1A1A] text-white font-serif text-base flex items-center justify-center">
            J
          </span>
          <div>
            <span className="font-mono text-[8px] tracking-[0.3em] uppercase text-black/45 block leading-none">
              STYLE WITH J
            </span>
            <h1 className="font-serif text-lg sm:text-xl font-light text-[#1A1A1A] leading-tight">
              Atelier Studio Admin
            </h1>
          </div>
        </div>

        {/* Live Cloud Sync Indicator */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-black/10 font-mono text-[9.5px]">
          <span
            className={`w-2 h-2 rounded-full ${
              syncState.status === 'saving'
                ? 'bg-amber-500 animate-ping'
                : syncState.status === 'error'
                ? 'bg-red-500'
                : dbStatus?.connected
                ? 'bg-emerald-500'
                : 'bg-neutral-400'
            }`}
          />
          <span className="text-black/75">
            {syncState.status !== 'idle'
              ? syncState.message
              : dbStatus?.connected
              ? `Cloud Sync Active (v${dbStatus.version || 1})`
              : dbStatus?.message || 'Checking database...'}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => selectTab('backups')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FAF9F6] hover:bg-[#EFECE6] border border-black/15 text-[9px] font-mono uppercase tracking-wider rounded-xs cursor-pointer transition-colors"
          >
            <span>⛨</span>
            <span>Backups</span>
          </button>

          <Link
            href="/"
            target="_blank"
            className="px-3.5 py-1.5 bg-[#1A1A1A] hover:bg-black text-white font-mono text-[9px] uppercase tracking-[0.18em] rounded-xs transition-colors flex items-center gap-1.5"
          >
            <span>Live Site</span>
            <span>↗</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 border border-red-200 text-red-700 hover:bg-red-50 font-mono text-[9px] tracking-[0.15em] uppercase rounded-xs transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Navigation Bar */}
      <div className="lg:hidden bg-white border-b border-black/10 px-4 py-3 flex items-center gap-3 sticky top-16 z-30">
        <label className="font-mono text-[8.5px] uppercase tracking-wider text-black/50 whitespace-nowrap font-bold">
          Section:
        </label>
        <select
          value={activeTab}
          onChange={(e) => selectTab(e.target.value as TabType)}
          className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-black/15 font-mono text-xs text-[#1A1A1A] rounded-xs outline-none"
        >
          {navGroups.map((group) => (
            <optgroup key={group.heading} label={group.heading}>
              {group.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}{' '}
                  {item.count !== undefined ? `(${item.count})` : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Real-Time Sync Toast / Notification */}
      {syncState.status !== 'idle' && (
        <div
          className={`fixed bottom-5 right-5 px-5 py-3 font-mono text-[10px] tracking-[0.15em] rounded-xs shadow-xl z-50 border flex items-center gap-2.5 ${
            syncState.status === 'error'
              ? 'bg-red-700 text-white border-red-400'
              : syncState.status === 'saving'
              ? 'bg-amber-600 text-white border-amber-300'
              : 'bg-[#1A1A1A] text-white border-white/20'
          }`}
        >
          <span>
            {syncState.status === 'saving'
              ? '⏳'
              : syncState.status === 'error'
              ? '⚠️'
              : '✓'}
          </span>
          <span>{syncState.message}</span>
        </div>
      )}

      {adminNotice && (
        <div
          className={`fixed bottom-5 left-5 sm:left-auto sm:right-5 ${
            adminNotice.isError ? 'bg-red-700 text-white' : 'bg-[#1A1A1A] text-white'
          } px-5 py-3.5 font-mono text-[10px] tracking-[0.12em] rounded-xs shadow-2xl z-50 border border-white/20 flex items-center gap-3`}
        >
          <span>{adminNotice.msg}</span>
          <button
            type="button"
            onClick={() => setAdminNotice(null)}
            className="cursor-pointer text-white/70 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {/* Restore Backup Modal */}
      {restoreModalData && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 z-50">
          <div className="bg-white border border-black/20 p-6 sm:p-8 max-w-lg w-full rounded-md flex flex-col gap-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/10 pb-3">
              <span className="font-mono text-[9px] tracking-[0.3em] uppercase text-red-600 font-bold">
                ⚠️ DISASTER RECOVERY RESTORATION
              </span>
              <button
                type="button"
                onClick={() => setRestoreModalData(null)}
                className="font-mono text-xs text-black/40 hover:text-black cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <h3 className="font-serif text-xl sm:text-2xl font-light text-black">
                Restore Database Snapshot?
              </h3>
              <p className="font-sans text-xs text-black/70 leading-relaxed mt-2">
                You are about to restore the production database to the snapshot below:
              </p>
              <div className="bg-[#FAF9F6] border border-black/10 p-3 mt-2 rounded-xs font-mono text-[10px] text-black/80 flex flex-col gap-1">
                <div>
                  <strong>Backup ID:</strong> {restoreModalData.backupId}
                </div>
                <div>
                  <strong>Created:</strong>{' '}
                  {new Date(restoreModalData.createdAt).toLocaleString()}
                </div>
                <div>
                  <strong>Type:</strong> {restoreModalData.type || 'Manual'}
                </div>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 p-3 rounded-xs font-sans text-[11px] text-amber-900 leading-relaxed">
              🛡️ <strong>Safety Guarantee:</strong> An automatic pre-restore snapshot of the current live database is created right before restoring.
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[8.5px] uppercase tracking-wider text-black/60 font-semibold">
                Type <span className="text-black font-bold">CONFIRM_RESTORE</span> to authorize:
              </label>
              <input
                type="text"
                value={confirmRestoreInput}
                onChange={(e) => setConfirmRestoreInput(e.target.value)}
                placeholder="CONFIRM_RESTORE"
                className="w-full px-3 py-2 border border-black/20 font-mono text-xs text-black uppercase outline-none focus:border-red-500 rounded-xs"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={handleExecuteRestore}
                disabled={isRestoring || confirmRestoreInput !== 'CONFIRM_RESTORE'}
                className={`flex-1 py-3 font-mono text-[10px] uppercase tracking-wider rounded-xs text-white ${
                  confirmRestoreInput === 'CONFIRM_RESTORE'
                    ? 'bg-red-600 hover:bg-red-700 cursor-pointer shadow-md'
                    : 'bg-black/20 cursor-not-allowed'
                }`}
              >
                {isRestoring ? 'Restoring Production DB...' : 'Execute Restoration →'}
              </button>
              <button
                type="button"
                onClick={() => setRestoreModalData(null)}
                className="px-5 py-3 border border-black/20 font-mono text-[10px] uppercase tracking-wider rounded-xs hover:bg-black/5 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Local Reset Cache Modal */}
      {resetModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 z-50">
          <div className="bg-white border border-black/15 p-6 sm:p-8 max-w-md w-full rounded-md flex flex-col gap-4 text-center shadow-xl">
            <h3 className="font-serif text-xl text-black">
              Reset Local Browser Cache?
            </h3>
            <p className="font-sans text-xs text-black/65 leading-relaxed">
              This clears your local browser preview cache back to default seeds. Production MongoDB data remains completely safe and untouched.
            </p>
            <div className="flex gap-3 mt-2">
              <button
                type="button"
                onClick={() => {
                  resetAllSiteData();
                  setResetModal(false);
                  showNotice('Local browser view reset to seed defaults.');
                }}
                className="flex-1 py-3 bg-red-600 text-white font-mono text-[10px] uppercase tracking-wider rounded-xs cursor-pointer hover:bg-red-700"
              >
                Yes, Reset Local
              </button>
              <button
                type="button"
                onClick={() => setResetModal(false)}
                className="flex-1 py-3 border border-black/20 font-mono text-[10px] uppercase tracking-wider rounded-xs cursor-pointer hover:bg-black/5"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Body Grid: Fixed Desktop Sidebar + Workspace */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 flex-shrink-0 border-r border-black/10 bg-white flex-col justify-between p-5 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
          <div className="flex flex-col gap-6">
            {navGroups.map((group) => (
              <div key={group.heading} className="flex flex-col gap-1.5">
                <span className="px-2.5 font-mono text-[8px] uppercase tracking-[0.25em] text-black/40 font-bold mb-1">
                  {group.heading}
                </span>
                {group.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full px-3 py-2.5 rounded-xs font-sans text-xs flex items-center justify-between transition-colors cursor-pointer text-left ${
                        active
                          ? 'bg-[#1A1A1A] text-white font-medium shadow-xs'
                          : 'text-black/75 hover:bg-[#FAF9F6] hover:text-black'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className={`text-[11px] w-4 text-center ${
                            active ? 'text-white/80' : 'text-black/40'
                          }`}
                        >
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </span>
                      {item.count !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 text-[9px] font-mono rounded-xs ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-black/5 text-black/55'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="pt-4 mt-6 border-t border-black/10 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setResetModal(true)}
              className="w-full py-2 px-3 border border-black/15 text-black/55 hover:text-black hover:border-black/30 font-mono text-[8.5px] uppercase tracking-wider rounded-xs cursor-pointer text-center"
            >
              Reset Local Cache
            </button>
          </div>
        </aside>

        {/* Main Workspace Panel */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-10 flex flex-col gap-6">
          {/* Quick Studio Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => selectTab('categories')}
              className="bg-white border border-black/10 hover:border-black/30 p-3.5 rounded-md text-left transition-colors cursor-pointer"
            >
              <span className="font-mono text-[8px] uppercase tracking-wider text-black/45 block">
                Categories Edits
              </span>
              <span className="font-serif text-xl font-light text-[#1A1A1A] mt-0.5 block">
                9 Curated Cards
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectTab('services')}
              className="bg-white border border-black/10 hover:border-black/30 p-3.5 rounded-md text-left transition-colors cursor-pointer"
            >
              <span className="font-mono text-[8px] uppercase tracking-wider text-black/45 block">
                Services
              </span>
              <span className="font-serif text-xl font-light text-[#1A1A1A] mt-0.5 block">
                {services.length} Active
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectTab('transformations')}
              className="bg-white border border-black/10 hover:border-black/30 p-3.5 rounded-md text-left transition-colors cursor-pointer"
            >
              <span className="font-mono text-[8px] uppercase tracking-wider text-black/45 block">
                Transformations
              </span>
              <span className="font-serif text-xl font-light text-[#1A1A1A] mt-0.5 block">
                {transformations.length} Pairs
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectTab('backups')}
              className="bg-white border border-black/10 hover:border-black/30 p-3.5 rounded-md text-left transition-colors cursor-pointer"
            >
              <span className="font-mono text-[8px] uppercase tracking-wider text-black/45 block">
                Cloud Storage
              </span>
              <span className="font-mono text-xs font-semibold text-emerald-700 mt-1.5 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {dbStatus?.connected ? 'Connected' : 'Local Mode'}
              </span>
            </button>
          </div>

          {/* ── TAB: CATEGORIES PAGE EDITS ── */}
          {activeTab === 'categories' && (
            <div className="flex flex-col gap-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-black/10 p-5 sm:p-6 rounded-md">
                <div>
                  <h2 className="font-serif text-2xl font-light">
                    Categories Page & Edit Galleries
                  </h2>
                  <p className="font-sans text-xs text-black/60 mt-1">
                    Manage titles, descriptions, and multi-photo galleries for Contemporary Dressing, Resort & Destination Wear, and Bridal, Festive & Beyond.
                  </p>
                </div>
                <Link
                  href="/categories"
                  target="_blank"
                  className="px-4 py-2 border border-black/20 hover:border-black font-mono text-[9px] uppercase tracking-wider rounded-xs whitespace-nowrap self-start sm:self-auto"
                >
                  Preview Categories ↗
                </Link>
              </div>

              {ALL_CURATED_CATEGORIES.map((group) => (
                <div key={group.groupTitle} className="flex flex-col gap-4">
                  <h3 className="font-serif text-xl font-light border-b border-black/10 pb-2">
                    {group.groupTitle}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {group.items.map((defaultEdit) => {
                      const current =
                        looks.find((l) => l.id === defaultEdit.id) || defaultEdit;
                      const imgList =
                        current.images && current.images.length > 0
                          ? current.images
                          : [current.image];

                      return (
                        <div
                          key={current.id}
                          className="bg-white border border-black/10 p-4 rounded-md flex flex-col gap-3.5 shadow-2xs"
                        >
                          <div className="relative aspect-[4/3] bg-black/5 rounded-xs overflow-hidden border border-black/10">
                            {imgList[0] && (
                              <img
                                src={imgList[0]}
                                alt={current.title}
                                className="w-full h-full object-cover object-top"
                              />
                            )}
                            <span className="absolute bottom-2 right-2 bg-black/75 text-white px-2 py-0.5 text-[8px] font-mono rounded-xs">
                              {imgList.length} photos
                            </span>
                          </div>
                          <div>
                            <h4 className="font-serif text-lg font-light">
                              {current.title}
                            </h4>
                            <p className="font-sans text-xs text-black/65 mt-1 line-clamp-2">
                              {current.story}
                            </p>
                          </div>
                          <div className="flex gap-2 mt-auto pt-2 border-t border-black/10">
                            <button
                              type="button"
                              onClick={() => {
                                setCategoryEditForm(current);
                                setEditingId(current.id);
                                setView('edit');
                              }}
                              className="flex-1 py-2 border border-black/20 hover:border-black font-mono text-[9px] uppercase tracking-wider rounded-xs cursor-pointer"
                            >
                              Edit Card & Photos
                            </button>
                            <Link
                              href={`/lookbook/${current.id}`}
                              target="_blank"
                              className="px-3 py-2 bg-[#FAF9F6] border border-black/15 font-mono text-[9px] uppercase rounded-xs hover:bg-black/5"
                            >
                              View ↗
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── TAB: HERO SECTION ── */}
          {activeTab === 'hero' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateHero(tempHero);
              }}
              className="bg-white border border-black/10 p-5 sm:p-8 rounded-md flex flex-col gap-6 shadow-2xs"
            >
              <div className="border-b border-black/10 pb-4">
                <h2 className="font-serif text-2xl font-light">
                  Hero Section Content & Imagery
                </h2>
                <p className="font-sans text-xs text-black/60 mt-1">
                  Customize the opening headline, button label, and desktop/mobile hero photography.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <span className="font-mono text-[8.5px] uppercase tracking-wider text-black/60 font-bold block mb-2">
                    DESKTOP HERO IMAGE
                  </span>
                  <ImageUploadField
                    image={tempHero.desktopImage || ''}
                    onImageChange={(img) =>
                      setTempHero((p) => ({ ...p, desktopImage: img }))
                    }
                  />
                  <div className="mt-3">
                    <label className="font-mono text-[8px] tracking-[0.22em] uppercase text-black/50 font-bold">
                      Desktop Position (objectPosition)
                    </label>
                    <input
                      type="text"
                      value={tempHero.desktopImagePosition || 'center 50%'}
                      onChange={(e) =>
                        setTempHero((p) => ({
                          ...p,
                          desktopImagePosition: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2 border border-black/15 bg-[#FAF9F6] font-mono text-xs rounded-xs outline-none focus:border-black mt-1"
                    />
                  </div>
                </div>

                <div>
                  <span className="font-mono text-[8.5px] uppercase tracking-wider text-black/60 font-bold block mb-2">
                    MOBILE HERO IMAGE
                  </span>
                  <ImageUploadField
                    image={tempHero.mobileImage || ''}
                    onImageChange={(img) =>
                      setTempHero((p) => ({ ...p, mobileImage: img }))
                    }
                  />
                  <div className="mt-3">
                    <label className="font-mono text-[8px] tracking-[0.22em] uppercase text-black/50 font-bold">
                      Mobile Position (objectPosition)
                    </label>
                    <input
                      type="text"
                      value={tempHero.mobileImagePosition || 'center 15%'}
                      onChange={(e) =>
                        setTempHero((p) => ({
                          ...p,
                          mobileImagePosition: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2 border border-black/15 bg-[#FAF9F6] font-mono text-xs rounded-xs outline-none focus:border-black mt-1"
                    />
                  </div>
                </div>
              </div>

              <FormField
                label="Eyebrow Subtitle"
                value={tempHero.eyebrow}
                onChange={(v) => setTempHero((p) => ({ ...p, eyebrow: v }))}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  label="Title Line 1"
                  value={tempHero.titleLine1}
                  onChange={(v) => setTempHero((p) => ({ ...p, titleLine1: v }))}
                  required
                />
                <FormField
                  label="Title Line 2"
                  value={tempHero.titleLine2}
                  onChange={(v) => setTempHero((p) => ({ ...p, titleLine2: v }))}
                  required
                />
                <FormField
                  label="Title Italic Accent"
                  value={tempHero.titleItalic}
                  onChange={(v) => setTempHero((p) => ({ ...p, titleItalic: v }))}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Description Line 1"
                  value={tempHero.subtitleLine1}
                  onChange={(v) =>
                    setTempHero((p) => ({ ...p, subtitleLine1: v }))
                  }
                  required
                />
                <FormField
                  label="Description Line 2"
                  value={tempHero.subtitleLine2}
                  onChange={(v) =>
                    setTempHero((p) => ({ ...p, subtitleLine2: v }))
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  label="Button Label"
                  value={tempHero.ctaText || 'Connect'}
                  onChange={(v) => setTempHero((p) => ({ ...p, ctaText: v }))}
                  required
                />
                <FormField
                  label="Button Link"
                  value={tempHero.ctaUrl || '/connect'}
                  onChange={(v) => setTempHero((p) => ({ ...p, ctaUrl: v }))}
                  required
                />
                <FormField
                  label="Right-side Editorial Callout"
                  value={tempHero.sideText}
                  onChange={(v) => setTempHero((p) => ({ ...p, sideText: v }))}
                  required
                />
              </div>

              <SaveSectionButton label="Save Hero Section Changes →" saving={syncState.status === 'saving'} />
            </form>
          )}

          {/* ── TAB: TRANSFORMATIONS ── */}
          {activeTab === 'transformations' && (
            <div className="flex flex-col gap-5">
              <SectionToolbar
                title="Transformations Case Studies"
                subtitle="Manage before & after pairs, narratives, and client quotes."
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                addLabel="+ Add Transformation"
                onAdd={() => {
                  setTransformationForm(EMPTY_TRANSFORMATION);
                  setEditingId(null);
                  setView('add');
                }}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredTransformations.map((t) => (
                  <div
                    key={t.id}
                    className="bg-white border border-black/10 p-5 rounded-md flex flex-col gap-4 shadow-2xs"
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="relative aspect-[3/4] bg-black/5 rounded-xs overflow-hidden border border-black/10">
                        {t.beforeImg ? (
                          <img
                            src={t.beforeImg}
                            alt="Before"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="flex items-center justify-center w-full h-full text-black/30 font-mono text-[8px]">
                            No Image
                          </div>
                        )}
                        <span className="absolute top-2 left-2 bg-black/80 text-white px-2 py-0.5 text-[7.5px] font-mono uppercase rounded-xs">
                          Before
                        </span>
                      </div>
                      <div className="relative aspect-[3/4] bg-black/5 rounded-xs overflow-hidden border border-black/10">
                        {t.afterImg ? (
                          <img
                            src={t.afterImg}
                            alt="After"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="flex items-center justify-center w-full h-full text-black/30 font-mono text-[8px]">
                            No Image
                          </div>
                        )}
                        <span className="absolute top-2 left-2 bg-black/80 text-white px-2 py-0.5 text-[7.5px] font-mono uppercase rounded-xs">
                          After
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-black/50 block">
                        {t.demographic}
                      </span>
                      <h3 className="font-serif text-lg font-light mt-0.5">
                        {t.client}
                      </h3>
                      <p className="font-sans text-xs text-black/65 italic mt-0.5">
                        "{t.concept}"
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-black/10 mt-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setTransformationForm({
                            client: t.client,
                            demographic: t.demographic,
                            concept: t.concept,
                            beforeImg: t.beforeImg,
                            afterImg: t.afterImg,
                            beforeStory: t.beforeStory,
                            afterStory: t.afterStory,
                            review: t.review || {
                              rating: 5,
                              quote: '',
                              author: '',
                              location: '',
                            },
                          });
                          setEditingId(t.id);
                          setView('edit');
                        }}
                        className="flex-1 py-2 border border-black/20 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-black/5 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete transformation for "${t.client}"?`)) {
                            deleteTransformation(t.id);
                          }
                        }}
                        className="py-2 px-3 border border-red-200 text-red-600 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-red-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB: SERVICES ── */}
          {activeTab === 'services' && (
            <div className="flex flex-col gap-5">
              <SectionToolbar
                title="Services (Our Services)"
                subtitle="Update service cards, detail summaries, deliverables, and photography."
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                addLabel="+ Add Service"
                onAdd={() => {
                  setServiceForm(EMPTY_SERVICE);
                  setEditingId(null);
                  setView('add');
                }}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredServices.map((s) => (
                  <div
                    key={s.id}
                    className="bg-white border border-black/10 p-4 rounded-md flex flex-col gap-3.5 shadow-2xs"
                  >
                    <div className="relative aspect-[16/10] bg-black/5 rounded-xs overflow-hidden border border-black/10">
                      {s.image ? (
                        <img
                          src={s.image}
                          alt={s.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex items-center justify-center w-full h-full text-black/30 font-mono text-[8px]">
                          No Image
                        </div>
                      )}
                      <span className="absolute top-2 left-2 bg-black/80 text-white px-2 py-0.5 text-[7.5px] font-mono uppercase rounded-xs">
                        {s.category}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-serif text-lg font-light">{s.name}</h3>
                      <p className="font-sans text-xs text-black/60 line-clamp-3 mt-1">
                        {s.desc}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-black/10 mt-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setServiceForm({
                            category: s.category,
                            name: s.name,
                            desc: s.desc,
                            image: s.image,
                            summary: s.summary || '',
                            points: s.points || [],
                          });
                          setEditingId(s.id);
                          setView('edit');
                        }}
                        className="flex-1 py-2 border border-black/20 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-black/5 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete service "${s.name}"?`)) {
                            deleteService(s.id);
                          }
                        }}
                        className="py-2 px-3 border border-red-200 text-red-600 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-red-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB: LOOKBOOK ── */}
          {activeTab === 'lookbook' && (
            <div className="flex flex-col gap-5">
              <SectionToolbar
                title="Lookbook Gallery"
                subtitle="Manage editorial gallery looks, multiple look photos, fabrics, and story notes."
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                addLabel="+ Add Look"
                onAdd={() => {
                  setLookForm(EMPTY_LOOK);
                  setEditingId(null);
                  setView('add');
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredLooks.map((l) => (
                  <div
                    key={l.id}
                    className="bg-white border border-black/10 p-4 rounded-md flex flex-col gap-3 shadow-2xs"
                  >
                    <div className="relative aspect-[3/4] bg-black/5 rounded-xs overflow-hidden border border-black/10">
                      {l.image ? (
                        <img
                          src={l.image}
                          alt={l.title}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex items-center justify-center w-full h-full text-black/30 font-mono text-[8px]">
                          No Image
                        </div>
                      )}
                      <span className="absolute top-2 left-2 bg-black/80 text-white px-2 py-0.5 text-[7.5px] font-mono uppercase rounded-xs">
                        LOOK {l.num}
                      </span>
                      {l.images && l.images.length > 1 && (
                        <span className="absolute bottom-2 right-2 bg-black/80 text-white px-2 py-0.5 text-[7.5px] font-mono rounded-xs">
                          {l.images.length} images
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-black/50 block">
                        {l.category}
                      </span>
                      <h3 className="font-serif text-base font-light mt-0.5">
                        {l.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-black/10 mt-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setLookForm({
                            title: l.title,
                            category: l.category,
                            tag: l.tag,
                            concept: l.concept,
                            fabric: l.fabric,
                            story: l.story,
                            occasion: l.occasion,
                            image: l.image,
                            images:
                              l.images && l.images.length > 0
                                ? l.images
                                : l.image
                                ? [l.image]
                                : [],
                          });
                          setEditingId(l.id);
                          setView('edit');
                        }}
                        className="flex-1 py-2 border border-black/20 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-black/5 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete look "${l.title}"?`)) {
                            deleteLook(l.id);
                          }
                        }}
                        className="py-2 px-3 border border-red-200 text-red-600 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-red-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB: ABOUT SECTION ── */}
          {activeTab === 'about' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateAbout(tempAbout);
              }}
              className="bg-white border border-black/10 p-5 sm:p-8 rounded-md flex flex-col gap-6 shadow-2xs"
            >
              <div className="border-b border-black/10 pb-4">
                <h2 className="font-serif text-2xl font-light">
                  About Section Content
                </h2>
                <p className="font-sans text-xs text-black/60 mt-1">
                  Edit the studio philosophy narrative, portrait image, and creative director details.
                </p>
              </div>

              <ImageUploadField
                image={tempAbout.creativeDirectorImage || ''}
                onImageChange={(img) =>
                  setTempAbout((p) => ({ ...p, creativeDirectorImage: img }))
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  label="Eyebrow Kicker"
                  value={tempAbout.eyebrow}
                  onChange={(v) => setTempAbout((p) => ({ ...p, eyebrow: v }))}
                  required
                />
                <FormField
                  label="Title Line 1"
                  value={tempAbout.titleLine1}
                  onChange={(v) => setTempAbout((p) => ({ ...p, titleLine1: v }))}
                  required
                />
                <FormField
                  label="Title Line 2"
                  value={tempAbout.titleLine2}
                  onChange={(v) => setTempAbout((p) => ({ ...p, titleLine2: v }))}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Philosophy Quote"
                  value={tempAbout.philosophyQuote}
                  onChange={(v) =>
                    setTempAbout((p) => ({ ...p, philosophyQuote: v }))
                  }
                  required
                />
                <FormField
                  label="Goal Quote"
                  value={tempAbout.goalQuote}
                  onChange={(v) =>
                    setTempAbout((p) => ({ ...p, goalQuote: v }))
                  }
                  required
                />
              </div>

              {(['storyParagraph1', 'storyParagraph2', 'storyParagraph3'] as const).map(
                (field, idx) => (
                  <div key={field} className="flex flex-col gap-1.5">
                    <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
                      Story Paragraph {idx + 1} *
                    </label>
                    <textarea
                      value={tempAbout[field]}
                      onChange={(e) =>
                        setTempAbout((p) => ({ ...p, [field]: e.target.value }))
                      }
                      rows={3}
                      className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
                      required
                    />
                  </div>
                )
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Director Title"
                  value={tempAbout.creativeDirectorTitle}
                  onChange={(v) =>
                    setTempAbout((p) => ({ ...p, creativeDirectorTitle: v }))
                  }
                  required
                />
                <FormField
                  label="Director Name"
                  value={tempAbout.creativeDirectorName}
                  onChange={(v) =>
                    setTempAbout((p) => ({ ...p, creativeDirectorName: v }))
                  }
                  required
                />
              </div>

              <SaveSectionButton label="Save About Section Changes →" saving={syncState.status === 'saving'} />
            </form>
          )}

          {/* ── TAB: MEET JENNIFER ── */}
          {activeTab === 'meet' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMeet(tempMeet);
              }}
              className="bg-white border border-black/10 p-5 sm:p-8 rounded-md flex flex-col gap-6 shadow-2xs"
            >
              <div className="border-b border-black/10 pb-4">
                <h2 className="font-serif text-2xl font-light">
                  Meet Jennifer Section
                </h2>
                <p className="font-sans text-xs text-black/60 mt-1">
                  Edit founder introduction, portrait photo, personal quote, and bio.
                </p>
              </div>

              <ImageUploadField
                image={tempMeet.image || ''}
                onImageChange={(img) =>
                  setTempMeet((p) => ({ ...p, image: img }))
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  label="Eyebrow Kicker"
                  value={tempMeet.eyebrow}
                  onChange={(v) => setTempMeet((p) => ({ ...p, eyebrow: v }))}
                  required
                />
                <FormField
                  label="Section Title"
                  value={tempMeet.title}
                  onChange={(v) => setTempMeet((p) => ({ ...p, title: v }))}
                  required
                />
                <FormField
                  label="Role / Subtitle"
                  value={tempMeet.subtitle}
                  onChange={(v) => setTempMeet((p) => ({ ...p, subtitle: v }))}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
                  Bio Overview Text *
                </label>
                <textarea
                  value={tempMeet.bioText}
                  onChange={(e) =>
                    setTempMeet((p) => ({ ...p, bioText: e.target.value }))
                  }
                  rows={3}
                  className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
                  Personal Quote *
                </label>
                <textarea
                  value={tempMeet.quote}
                  onChange={(e) =>
                    setTempMeet((p) => ({ ...p, quote: e.target.value }))
                  }
                  rows={3}
                  className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Philosophy Accent Title"
                  value={tempMeet.accentTitle}
                  onChange={(v) =>
                    setTempMeet((p) => ({ ...p, accentTitle: v }))
                  }
                  required
                />
                <FormField
                  label="Philosophy Accent Text"
                  value={tempMeet.accentText}
                  onChange={(v) =>
                    setTempMeet((p) => ({ ...p, accentText: v }))
                  }
                  required
                />
              </div>

              <SaveSectionButton label="Save Meet Jennifer Changes →" saving={syncState.status === 'saving'} />
            </form>
          )}

          {/* ── TAB: CLIENTELE (AUDIENCES) ── */}
          {activeTab === 'audiences' && (
            <div className="flex flex-col gap-5">
              <SectionToolbar
                title="Clientele Segments"
                subtitle="Manage who we style across professionals, brides, and public figures."
                addLabel="+ Add Segment"
                onAdd={() => {
                  setAudienceForm(EMPTY_AUDIENCE);
                  setEditingId(null);
                  setView('add');
                }}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {audiences.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white border border-black/10 p-4 rounded-md flex flex-col gap-3.5 shadow-2xs"
                  >
                    <div className="relative aspect-[16/9] bg-black/5 rounded-xs overflow-hidden border border-black/10">
                      {a.image ? (
                        <img
                          src={a.image}
                          alt={a.title}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex items-center justify-center w-full h-full text-black/30 font-mono text-[8px]">
                          No Image
                        </div>
                      )}
                      <span className="absolute top-2 left-2 bg-black/80 text-white px-2 py-0.5 text-[7.5px] font-mono uppercase rounded-xs">
                        {a.keyword}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-serif text-lg font-light">
                        {a.title}
                      </h3>
                      <p className="font-sans text-xs text-black/60 mt-1 line-clamp-3">
                        {a.desc}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-black/10 mt-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setAudienceForm({
                            keyword: a.keyword,
                            title: a.title,
                            desc: a.desc,
                            image: a.image,
                            slug: a.slug,
                          });
                          setEditingId(a.id);
                          setView('edit');
                        }}
                        className="flex-1 py-2 border border-black/20 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-black/5 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete audience segment "${a.title}"?`)) {
                            deleteAudience(a.id);
                          }
                        }}
                        className="py-2 px-3 border border-red-200 text-red-600 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-red-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB: JOURNAL ARTICLES ── */}
          {activeTab === 'articles' && (
            <div className="flex flex-col gap-5">
              <SectionToolbar
                title="Journal & Style Insights"
                subtitle="Manage blog articles, categories, excerpts, and thumbnails."
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                addLabel="+ Add Article"
                onAdd={() => {
                  setArticleForm(EMPTY_ARTICLE);
                  setEditingId(null);
                  setView('add');
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredArticles.map((art) => (
                  <div
                    key={art.id}
                    className="bg-white border border-black/10 p-4 rounded-md flex flex-col gap-3.5 shadow-2xs"
                  >
                    <div className="relative aspect-[16/10] bg-black/5 rounded-xs overflow-hidden border border-black/10">
                      {art.image ? (
                        <img
                          src={art.image}
                          alt={art.title}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex items-center justify-center w-full h-full text-black/30 font-mono text-[8px]">
                          No Image
                        </div>
                      )}
                      <span className="absolute top-2 left-2 bg-black/80 text-white px-2 py-0.5 text-[7.5px] font-mono uppercase rounded-xs">
                        {art.category}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-serif text-base font-light">
                        {art.title}
                      </h3>
                      <p className="font-sans text-xs text-black/60 mt-1 line-clamp-2">
                        {art.excerpt}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-black/10 mt-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setArticleForm({
                            title: art.title,
                            category: art.category,
                            image: art.image,
                            excerpt: art.excerpt,
                          });
                          setEditingId(art.id);
                          setView('edit');
                        }}
                        className="flex-1 py-2 border border-black/20 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-black/5 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete article "${art.title}"?`)) {
                            deleteArticle(art.id);
                          }
                        }}
                        className="py-2 px-3 border border-red-200 text-red-600 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-red-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB: TESTIMONIALS ── */}
          {activeTab === 'testimonials' && (
            <div className="flex flex-col gap-5">
              <SectionToolbar
                title="Client Reviews & Testimonials"
                subtitle="Manage review quotes, client names, roles, and locations."
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                addLabel="+ Add Review"
                onAdd={() => {
                  setTestimonialForm(EMPTY_TESTIMONIAL);
                  setEditingId(null);
                  setView('add');
                }}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredTestimonials.map((t) => (
                  <div
                    key={t.id}
                    className="bg-white border border-black/10 p-5 rounded-md flex flex-col gap-3 shadow-2xs"
                  >
                    <div className="text-amber-500 text-xs">★★★★★</div>
                    <p className="font-serif text-sm font-light text-black/85 italic leading-relaxed line-clamp-4">
                      "{t.text}"
                    </p>
                    <div className="pt-2 border-t border-black/10 mt-auto">
                      <h4 className="font-serif text-sm font-light">{t.name}</h4>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-black/50 block">
                        {t.role} • {t.location}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setTestimonialForm({
                            name: t.name,
                            role: t.role,
                            location: t.location,
                            text: t.text,
                            avatar: t.avatar,
                          });
                          setEditingId(t.id);
                          setView('edit');
                        }}
                        className="flex-1 py-1.5 border border-black/20 font-mono text-[8.5px] uppercase tracking-wider rounded-xs hover:bg-black/5 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete review from "${t.name}"?`)) {
                            deleteTestimonial(t.id);
                          }
                        }}
                        className="py-1.5 px-3 border border-red-200 text-red-600 font-mono text-[8.5px] uppercase tracking-wider rounded-xs hover:bg-red-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB: STUDIO & CONTACT ── */}
          {activeTab === 'contact' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateContact(tempContact);
              }}
              className="bg-white border border-black/10 p-5 sm:p-8 rounded-md flex flex-col gap-6 shadow-2xs"
            >
              <div className="border-b border-black/10 pb-4">
                <h2 className="font-serif text-2xl font-light">
                  Studio & Contact Information
                </h2>
                <p className="font-sans text-xs text-black/60 mt-1">
                  Update consultation studio address, phone, email, hours, and social links.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Contact Heading"
                  value={tempContact.heading}
                  onChange={(v) =>
                    setTempContact((p) => ({ ...p, heading: v }))
                  }
                  required
                />
                <FormField
                  label="Studio Street Address"
                  value={tempContact.address}
                  onChange={(v) =>
                    setTempContact((p) => ({ ...p, address: v }))
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Consultation Phone"
                  value={tempContact.phone}
                  onChange={(v) => setTempContact((p) => ({ ...p, phone: v }))}
                  required
                />
                <FormField
                  label="Atelier Email"
                  value={tempContact.email}
                  onChange={(v) => setTempContact((p) => ({ ...p, email: v }))}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  label="Consultation Hours"
                  value={tempContact.hours}
                  onChange={(v) => setTempContact((p) => ({ ...p, hours: v }))}
                  required
                />
                <FormField
                  label="WhatsApp Direct Phone"
                  value={tempContact.whatsappPhone || ''}
                  onChange={(v) =>
                    setTempContact((p) => ({ ...p, whatsappPhone: v }))
                  }
                  placeholder="e.g. 918078341747"
                />
                <FormField
                  label="Instagram Link"
                  value={tempContact.instagramUrl || ''}
                  onChange={(v) =>
                    setTempContact((p) => ({ ...p, instagramUrl: v }))
                  }
                  placeholder="https://instagram.com/..."
                />
              </div>

              <SaveSectionButton label="Save Contact Information Changes →" saving={syncState.status === 'saving'} />
            </form>
          )}

          {/* ── TAB: BOOKING CTA BANNER ── */}
          {activeTab === 'cta' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateCtaBanner(tempCta);
              }}
              className="bg-white border border-black/10 p-5 sm:p-8 rounded-md flex flex-col gap-6 shadow-2xs"
            >
              <div className="border-b border-black/10 pb-4">
                <h2 className="font-serif text-2xl font-light">
                  Makeover Call-To-Action Banner
                </h2>
                <p className="font-sans text-xs text-black/60 mt-1">
                  Update the conversion banner shown at the bottom of site pages.
                </p>
              </div>

              <FormField
                label="Eyebrow Kicker"
                value={tempCta.kicker}
                onChange={(v) => setTempCta((p) => ({ ...p, kicker: v }))}
                required
              />
              <FormField
                label="Main Banner Headline"
                value={tempCta.title}
                onChange={(v) => setTempCta((p) => ({ ...p, title: v }))}
                required
              />

              <div className="flex flex-col gap-1.5">
                <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
                  Banner Subtitle *
                </label>
                <textarea
                  value={tempCta.subtitle}
                  onChange={(e) =>
                    setTempCta((p) => ({ ...p, subtitle: e.target.value }))
                  }
                  rows={3}
                  className="w-full px-4 py-3 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black resize-none"
                  required
                />
              </div>

              <FormField
                label="Button Label Text"
                value={tempCta.buttonText}
                onChange={(v) => setTempCta((p) => ({ ...p, buttonText: v }))}
                required
              />

              <div className="p-5 bg-[#1A1A1A] text-white rounded-xs flex flex-col gap-2">
                <span className="font-mono text-[8px] uppercase tracking-wider text-white/50">
                  {tempCta.kicker || 'BESPOKE STYLING'}
                </span>
                <h3 className="font-serif text-lg font-light text-white">
                  {tempCta.title || 'Ready for Your Complete Style Makeover?'}
                </h3>
                <p className="font-sans text-xs text-white/70 max-w-xl">
                  {tempCta.subtitle}
                </p>
                <div className="pt-2">
                  <span className="inline-block px-5 py-2.5 bg-white text-black font-mono text-[9px] uppercase tracking-[0.2em] font-semibold rounded-xs">
                    {tempCta.buttonText || 'Book a Consultation'} →
                  </span>
                </div>
              </div>

              <SaveSectionButton label="Save Makeover CTA Changes →" saving={syncState.status === 'saving'} />
            </form>
          )}

          {/* ── TAB: BACKUPS & RECOVERY ── */}
          {activeTab === 'backups' && (
            <div className="flex flex-col gap-5">
              <div className="bg-white border border-black/10 p-5 sm:p-7 rounded-md shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-[8.5px] tracking-[0.25em] uppercase text-emerald-700 font-bold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    DATABASE PERSISTENCE & RECOVERY
                  </span>
                  <h2 className="font-serif text-2xl font-light mt-1">
                    Database Backups & Restore Points
                  </h2>
                  <p className="font-sans text-xs text-black/60 mt-1 max-w-xl">
                    Verified snapshots stored independently in MongoDB Atlas (`stylewithj.backups`) so deployments never erase your data.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCreateBackup}
                  disabled={isBackingUp}
                  className="px-5 py-3 bg-[#1A1A1A] hover:bg-black text-white font-mono text-[9.5px] uppercase tracking-[0.2em] rounded-xs cursor-pointer shadow-sm whitespace-nowrap"
                >
                  {isBackingUp ? '⏳ Saving Snapshot...' : '💾 Create Backup Now'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-black/10 p-4 rounded-md">
                  <span className="font-mono text-[8px] uppercase tracking-wider text-black/45">
                    Database Provider
                  </span>
                  <p className="font-mono text-xs font-semibold mt-1">
                    MongoDB Atlas Cloud
                  </p>
                  <span className="font-sans text-[10px] text-emerald-700">
                    Independent & Persistent
                  </span>
                </div>
                <div className="bg-white border border-black/10 p-4 rounded-md">
                  <span className="font-mono text-[8px] uppercase tracking-wider text-black/45">
                    Backup Frequency
                  </span>
                  <p className="font-mono text-xs font-semibold mt-1">
                    {backupStatus?.frequency || 'Every Save + Manual'}
                  </p>
                  <span className="font-sans text-[10px] text-black/60">
                    Pre-restore safety points
                  </span>
                </div>
                <div className="bg-white border border-black/10 p-4 rounded-md">
                  <span className="font-mono text-[8px] uppercase tracking-wider text-black/45">
                    Restore Points
                  </span>
                  <p className="font-mono text-xs font-semibold text-emerald-700 mt-1">
                    ✓ {backups.length} Verified Snapshots
                  </p>
                  <span className="font-sans text-[10px] text-black/60">
                    1-Click Restoration Ready
                  </span>
                </div>
              </div>

              <div className="bg-white border border-black/10 rounded-md overflow-hidden shadow-2xs">
                <div className="px-5 py-4 border-b border-black/10 flex items-center justify-between bg-[#FAF9F6]">
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] font-bold text-black/75">
                    Available Restore Points ({backups.length})
                  </h3>
                  <button
                    type="button"
                    onClick={loadBackups}
                    className="font-mono text-[9px] uppercase tracking-wider text-black/60 hover:text-black cursor-pointer"
                  >
                    ↻ Refresh
                  </button>
                </div>

                {backupsLoading ? (
                  <div className="p-8 text-center font-mono text-xs text-black/40">
                    Loading backups...
                  </div>
                ) : backups.length === 0 ? (
                  <div className="p-8 text-center font-sans text-xs text-black/50">
                    No backup snapshots yet. Click "Create Backup Now" to capture one.
                  </div>
                ) : (
                  <div className="divide-y divide-black/10">
                    {backups.map((b) => (
                      <div
                        key={b.backupId}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9F6]"
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] font-bold">
                              {b.backupId}
                            </span>
                            <span className="px-2 py-0.5 bg-black/5 border border-black/10 text-[8px] font-mono uppercase rounded-xs">
                              {b.type || 'Manual'}
                            </span>
                            {b.verified && (
                              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[8px] font-mono uppercase rounded-xs">
                                Verified
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[10px] font-mono text-black/50 flex-wrap">
                            <span>
                              📅 {new Date(b.createdAt).toLocaleString()}
                            </span>
                            <span>•</span>
                            <span>
                              📦 {Math.round((b.sizeBytes || 0) / 1024)} KB
                            </span>
                            <span>•</span>
                            <span>👤 {b.createdBy || 'Admin'}</span>
                          </div>
                          {b.note && (
                            <span className="text-[10.5px] font-sans text-black/65 italic">
                              {b.note}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setRestoreModalData(b);
                            setConfirmRestoreInput('');
                          }}
                          className="self-start sm:self-auto px-4 py-2 border border-red-300 text-red-700 hover:bg-red-50 font-mono text-[9px] uppercase tracking-wider rounded-xs cursor-pointer"
                        >
                          Restore →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB: VERSION HISTORY ── */}
          {activeTab === 'versions' && (
            <div className="flex flex-col gap-5">
              <div className="bg-white border border-black/10 p-5 sm:p-7 rounded-md shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-2xl font-light">
                    Section Version History
                  </h2>
                  <p className="font-sans text-xs text-black/60 mt-1 max-w-xl">
                    Every section update records the previous state automatically so you can roll back any section in 1 click.
                  </p>
                </div>

                <select
                  value={versionFilter}
                  onChange={(e) => setVersionFilter(e.target.value)}
                  className="px-3.5 py-2 bg-[#FAF9F6] border border-black/15 font-mono text-xs rounded-xs outline-none cursor-pointer"
                >
                  <option value="all_sections">All Sections</option>
                  <option value="hero">Hero</option>
                  <option value="about">About</option>
                  <option value="meet">Meet</option>
                  <option value="services">Services</option>
                  <option value="transformations">Transformations</option>
                  <option value="looks">Lookbook / Categories</option>
                  <option value="testimonials">Testimonials</option>
                  <option value="articles">Articles</option>
                  <option value="audiences">Clientele</option>
                  <option value="contact">Contact</option>
                  <option value="ctaBanner">Booking CTA</option>
                </select>
              </div>

              <div className="bg-white border border-black/10 rounded-md overflow-hidden shadow-2xs">
                <div className="px-5 py-4 border-b border-black/10 flex items-center justify-between bg-[#FAF9F6]">
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] font-bold text-black/75">
                    Historical Snapshots ({versions.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => loadVersions(versionFilter)}
                    className="font-mono text-[9px] uppercase tracking-wider text-black/60 hover:text-black cursor-pointer"
                  >
                    ↻ Refresh
                  </button>
                </div>

                {versionsLoading ? (
                  <div className="p-8 text-center font-mono text-xs text-black/40">
                    Loading version history...
                  </div>
                ) : versions.length === 0 ? (
                  <div className="p-8 text-center font-sans text-xs text-black/50">
                    No historical snapshots recorded yet for this filter.
                  </div>
                ) : (
                  <div className="divide-y divide-black/10">
                    {versions.map((v) => (
                      <div
                        key={v.versionId}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9F6]"
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 bg-[#1A1A1A] text-white text-[8px] font-mono uppercase rounded-xs font-semibold">
                              {v.sectionKey}
                            </span>
                            <span className="font-mono text-[10px] text-black/70">
                              {v.versionId}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[10px] font-mono text-black/50">
                            <span>📅 {new Date(v.timestamp).toLocaleString()}</span>
                            <span>•</span>
                            <span>👤 {v.updatedBy || 'Admin'}</span>
                          </div>
                          <span className="text-[11px] font-sans text-black/75">
                            {v.note || `Update applied to ${v.sectionKey}`}
                          </span>
                        </div>

                        {v.restorable && (
                          <button
                            type="button"
                            onClick={() =>
                              handleRollbackVersion(v.versionId, v.sectionKey)
                            }
                            className="self-start sm:self-auto px-4 py-2 border border-black/20 hover:border-black font-mono text-[9px] uppercase tracking-wider rounded-xs cursor-pointer"
                          >
                            Rollback This Section ↩
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB: AUDIT TRAIL ── */}
          {activeTab === 'audit' && (
            <div className="flex flex-col gap-5">
              <div className="bg-white border border-black/10 p-5 sm:p-7 rounded-md shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-2xl font-light">
                    Admin Audit Trail
                  </h2>
                  <p className="font-sans text-xs text-black/60 mt-1">
                    Chronological log of administrative updates, backups, and restorations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadAuditLogs}
                  className="px-4 py-2.5 border border-black/20 font-mono text-[9px] uppercase tracking-wider rounded-xs hover:bg-black/5 cursor-pointer"
                >
                  ↻ Refresh Audit Log
                </button>
              </div>

              <div className="bg-white border border-black/10 rounded-md overflow-hidden shadow-2xs">
                <div className="px-5 py-4 border-b border-black/10 bg-[#FAF9F6]">
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] font-bold text-black/75">
                    Recent Events ({auditLogs.length})
                  </h3>
                </div>

                {auditLogsLoading ? (
                  <div className="p-8 text-center font-mono text-xs text-black/40">
                    Loading audit trail...
                  </div>
                ) : auditLogs.length === 0 ? (
                  <div className="p-8 text-center font-sans text-xs text-black/50">
                    No audit log entries recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-black/10">
                    {auditLogs.map((log, idx) => (
                      <div
                        key={log._id || idx}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-[#FAF9F6]"
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 text-[7.5px] font-mono uppercase rounded-xs font-semibold ${
                                log.status === 'SUCCESS'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {log.status || 'LOG'}
                            </span>
                            <span className="font-mono text-[10.5px] font-bold text-black">
                              {log.action}
                            </span>
                            <span className="font-mono text-[9px] text-black/50">
                              [{log.target}]
                            </span>
                          </div>
                          <span className="font-sans text-[11px] text-black/70">
                            {log.details}
                          </span>
                        </div>
                        <div className="font-mono text-[9.5px] text-black/50 sm:text-right">
                          <div>{new Date(log.timestamp).toLocaleString()}</div>
                          <div>👤 {log.user}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

// ── HELPER COMPONENTS ──

function SectionToolbar({
  title,
  subtitle,
  searchQuery,
  onSearchChange,
  addLabel,
  onAdd,
}: {
  title: string;
  subtitle: string;
  searchQuery?: string;
  onSearchChange?: (val: string) => void;
  addLabel: string;
  onAdd: () => void;
}) {
  return (
    <div className="bg-white border border-black/10 p-5 sm:p-6 rounded-md flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
      <div>
        <h2 className="font-serif text-2xl font-light">{title}</h2>
        <p className="font-sans text-xs text-black/60 mt-0.5">{subtitle}</p>
      </div>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        {onSearchChange !== undefined && (
          <input
            type="search"
            value={searchQuery || ''}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter items..."
            className="px-3.5 py-2 border border-black/15 bg-[#FAF9F6] font-mono text-xs rounded-xs outline-none focus:border-black min-w-[180px]"
          />
        )}
        <button
          type="button"
          onClick={onAdd}
          className="px-4 py-2.5 bg-[#1A1A1A] hover:bg-black text-white font-mono text-[9.5px] uppercase tracking-[0.2em] rounded-xs cursor-pointer shadow-xs whitespace-nowrap"
        >
          {addLabel}
        </button>
      </div>
    </div>
  );
}

function SaveSectionButton({
  label,
  saving,
}: {
  label: string;
  saving?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={saving}
      className="py-3.5 bg-[#1A1A1A] hover:bg-black disabled:bg-black/50 text-white font-mono text-[10px] uppercase tracking-[0.25em] rounded-xs shadow-sm cursor-pointer transition-colors"
    >
      {saving ? '⏳ Saving Changes to Cloud...' : label}
    </button>
  );
}

function FormWrapper({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#1A1A1A]">
      <header className="border-b border-black/10 bg-white/95 backdrop-blur-xs sticky top-0 z-50 px-4 sm:px-8 lg:px-12 py-4 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="font-mono text-[9.5px] tracking-[0.2em] uppercase text-black/60 hover:text-black transition-colors cursor-pointer flex items-center gap-1"
          >
            ← Back
          </button>
          <span className="text-black/25">|</span>
          <span className="font-serif text-base sm:text-lg font-light truncate">
            {title}
          </span>
        </div>
      </header>
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
        {children}
      </div>
    </div>
  );
}

function compressImageFile(
  file: File,
  maxDim = 1280,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      if (!src) return resolve('');
      const img = new window.Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(src);
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(src);
        }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function MultiImageManager({
  images,
  onChange,
}: {
  images: string[];
  onChange: (imgs: string[]) => void;
}) {
  const [newPath, setNewPath] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  return (
    <div className="flex flex-col gap-3 p-4 sm:p-5 bg-[#FAF9F6] border border-black/10 rounded-xs">
      <div className="flex items-center justify-between">
        <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/60 font-bold">
          SECTION GALLERY IMAGES ({images.length})
        </label>
        <span className="font-sans text-[10px] text-black/50">
          First image is the primary cover
        </span>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {images.map((src, idx) => (
            <div
              key={`${src.slice(0, 24)}-${idx}`}
              className="relative aspect-[3/4] bg-[#D8D4CC] rounded-xs overflow-hidden border border-black/10"
            >
              <img
                src={src}
                alt={`Gallery ${idx + 1}`}
                className="w-full h-full object-cover object-top"
              />
              {idx === 0 && (
                <span className="absolute top-1.5 left-1.5 bg-black text-white px-2 py-0.5 text-[7px] font-mono uppercase rounded-xs">
                  Primary
                </span>
              )}
              <div className="absolute bottom-1.5 inset-x-1.5 flex gap-1">
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const reordered = [
                        src,
                        ...images.filter((_, i) => i !== idx),
                      ];
                      onChange(reordered);
                    }}
                    className="flex-1 bg-black/80 hover:bg-black text-white py-1 text-[7px] font-mono uppercase rounded-xs cursor-pointer"
                  >
                    Set Cover
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Remove this image from the gallery?')) {
                      onChange(images.filter((_, i) => i !== idx));
                    }
                  }}
                  className="bg-red-600/90 hover:bg-red-700 text-white px-2 py-1 text-[7px] font-mono uppercase rounded-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center pt-1">
        <label
          className={`flex-shrink-0 cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2.5 ${
            isProcessing ? 'bg-black/50' : 'bg-[#1A1A1A] hover:bg-black'
          } text-white text-[9px] tracking-[0.2em] uppercase font-mono font-semibold rounded-xs`}
        >
          <span>{isProcessing ? '⏳ Optimizing...' : '+ Upload Photo'}</span>
          <input
            type="file"
            accept="image/*"
            disabled={isProcessing}
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (!file.type.startsWith('image/')) {
                alert('Please select a valid image file.');
                return;
              }
              if (file.size > 15 * 1024 * 1024) {
                alert('Image file is too large (max 15MB).');
                return;
              }
              setIsProcessing(true);
              try {
                const optimized = await compressImageFile(file);
                if (optimized) onChange([...images, optimized]);
              } finally {
                setIsProcessing(false);
                e.target.value = '';
              }
            }}
          />
        </label>

        <input
          type="text"
          value={newPath}
          onChange={(e) => setNewPath(e.target.value)}
          placeholder="Or paste /images/... path and click Add"
          className="flex-1 px-3.5 py-2 border border-black/15 bg-white font-mono text-xs rounded-xs outline-none focus:border-black"
        />

        <button
          type="button"
          onClick={() => {
            const trimmed = newPath.trim();
            if (!trimmed) return;
            onChange([...images, trimmed]);
            setNewPath('');
          }}
          className="px-4 py-2.5 border border-black/20 hover:border-black font-mono text-[9px] uppercase tracking-wider rounded-xs cursor-pointer"
        >
          Add URL
        </button>
      </div>
    </div>
  );
}

function ImageUploadField({
  image,
  onImageChange,
}: {
  image: string;
  onImageChange: (v: string) => void;
}) {
  const [isProcessing, setIsProcessing] = useState(false);

  return (
    <div className="flex flex-col gap-3 p-4 bg-[#FAF9F6] border border-black/10 rounded-xs">
      <div className="flex items-center justify-between">
        <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/60 font-bold">
          IMAGE FILE OR URL <span className="text-red-500">*</span>
        </label>
        <span className="font-sans text-[10px] text-black/50">
          Upload or paste path
        </span>
      </div>

      {image && (
        <div className="relative w-full aspect-[16/9] overflow-hidden bg-[#D8D4CC] rounded-xs border border-black/10">
          <img
            src={image}
            alt="Preview"
            className="w-full h-full object-cover object-top"
          />
          <button
            type="button"
            onClick={() => {
              if (
                confirm(
                  'Clear this image? Previous versions stay preserved in Version History.'
                )
              ) {
                onImageChange('');
              }
            }}
            className="absolute top-2.5 right-2.5 bg-black/80 hover:bg-black text-white px-2.5 py-1 text-[8px] tracking-[0.15em] font-mono uppercase rounded-xs cursor-pointer"
          >
            ✕ Clear
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <label
          className={`flex-shrink-0 cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2.5 ${
            isProcessing ? 'bg-black/50' : 'bg-[#1A1A1A] hover:bg-black'
          } text-white text-[9px] tracking-[0.2em] uppercase font-mono font-semibold rounded-xs`}
        >
          <span>{isProcessing ? '⏳ Optimizing...' : '📁 Choose File'}</span>
          <input
            type="file"
            accept="image/*"
            disabled={isProcessing}
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (!file.type.startsWith('image/')) {
                alert('Please select a valid image file (JPG, PNG, WebP).');
                return;
              }
              if (file.size > 15 * 1024 * 1024) {
                alert('Image file is too large (max 15MB).');
                return;
              }
              if (
                image &&
                !confirm(
                  'Replace the existing image? Previous versions are safely preserved in Version History.'
                )
              ) {
                e.target.value = '';
                return;
              }
              setIsProcessing(true);
              try {
                const optimized = await compressImageFile(file);
                if (optimized) onImageChange(optimized);
              } catch {
                alert('Image optimization failed.');
              } finally {
                setIsProcessing(false);
              }
            }}
          />
        </label>
        <input
          type="text"
          value={image}
          onChange={(e) => onImageChange(e.target.value)}
          placeholder="Or paste /images/includes/IMG_0332.JPG.jpeg..."
          className="flex-1 px-3.5 py-2 border border-black/15 bg-white font-mono text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black"
        />
      </div>
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="font-mono text-[8.5px] tracking-[0.22em] uppercase text-black/55 font-bold">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full px-3.5 py-2.5 border border-black/15 bg-[#FAF9F6] font-sans text-xs text-[#1A1A1A] rounded-xs outline-none focus:border-black"
      />
    </div>
  );
}

function SubmitButtons({
  isAdd,
  onCancel,
}: {
  isAdd: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="flex items-center gap-3 pt-4 border-t border-black/10">
      <button
        type="submit"
        className="flex-1 py-3.5 bg-[#1A1A1A] hover:bg-black text-white font-mono text-[10px] uppercase tracking-[0.25em] rounded-xs shadow-sm cursor-pointer font-semibold"
      >
        {isAdd ? 'Create Entry →' : 'Update & Save Changes →'}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="px-6 py-3.5 border border-black/20 font-mono text-[10px] uppercase tracking-[0.2em] rounded-xs hover:bg-black/5 cursor-pointer"
      >
        Cancel
      </button>
    </div>
  );
}
