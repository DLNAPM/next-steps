import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useSettings } from '../contexts/SettingsContext';
import { Send, Bot, User, Lock, Sparkles, AlertCircle, Save, History, X, Plus, MessageSquare, Trash2, Share2, Printer, FileText, Search, Edit3, RefreshCw, BarChart3, PieChart, TrendingUp, ShieldCheck } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { marked } from 'marked';
import { collection, addDoc, getDocs, query, where, serverTimestamp, orderBy, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import PremiumModal from '../components/PremiumModal';
import AdvisorVisuals, { formatVisualValue } from '../components/AdvisorVisuals';
import { AdvisorMessage, AdvisorVisualData } from '../types/advisor';

interface SavedSession {
  id: string;
  name: string;
  createdAt: any;
  updatedAt?: any;
  messages: AdvisorMessage[];
  sharedWithEmail?: string;
}

const STARTER_PROMPTS = [
  {
    title: 'Net Worth & Asset Allocation',
    prompt: 'Analyze my complete net worth, break down my assets vs. liabilities by category, and show where my wealth is concentrated.',
    icon: PieChart,
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100/80',
  },
  {
    title: '10-Year Wealth & Debt Projection',
    prompt: 'Model a 10-year projection of my net worth and debt payoff under Conservative, Moderate, and Growth scenarios.',
    icon: TrendingUp,
    accent: 'text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100/80',
  },
  {
    title: 'Stock Portfolio & Gain/Loss Review',
    prompt: 'Review my stock holdings, compare invested amounts vs. current values, and highlight top performers and concentration risks.',
    icon: BarChart3,
    accent: 'text-sky-700 bg-sky-50 border-sky-200 hover:bg-sky-100/80',
  },
  {
    title: 'Estate & Family Liquidity Scenario',
    prompt: 'What happens to my family financially if I pass away? Compare liquid assets and insurance coverage against total debts and obligations.',
    icon: ShieldCheck,
    accent: 'text-violet-700 bg-violet-50 border-violet-200 hover:bg-violet-100/80',
  },
];

function sanitizeForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

export default function Advisor() {
  const { user } = useAuth();
  const { records } = useData();
  const { settings } = useSettings();
  const [messages, setMessages] = useState<AdvisorMessage[]>([
    {
      role: 'model',
      text: "Hello! I'm your AI Family Financial Advisor. Ask me anything about your assets, debts, stocks, insurance, or estate planning scenarios—I'll accompany every analysis with interactive, colorful graphs and structured financial tables tailored to your records."
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [savedSessions, setSavedSessions] = useState<SavedSession[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [sessionName, setSessionName] = useState('');
  const [renameValue, setRenameValue] = useState('');
  const [shareEmail, setShareEmail] = useState('');
  const [sessionToShare, setSessionToShare] = useState<SavedSession | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [showPremiumModal, setShowPremiumModal] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const activeSession = savedSessions.find(s => s.id === currentSessionId);

  const isSessionMatched = (session: SavedSession) => {
    if (!searchQuery.trim()) return false;
    const queryLower = searchQuery.toLowerCase();
    const nameMatch = session.name.toLowerCase().includes(queryLower);
    const messagesMatch = session.messages.some(msg => msg.text.toLowerCase().includes(queryLower));
    return nameMatch || messagesMatch;
  };

  const highlightMatchedText = (text: string, query: string) => {
    if (!query.trim()) return text;
    const parts = text.split(new RegExp(`(${query.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi'));
    return (
      <>
        {parts.map((part, i) => 
          part.toLowerCase() === query.toLowerCase() ? (
            <mark key={i} className="bg-amber-200 text-amber-950 font-semibold px-0.5 rounded transition-colors shadow-sm">
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </>
    );
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (user && !user.isDemo && !user.isGuest && db) {
      fetchSavedSessions();
    }
  }, [user]);

  const fetchSavedSessions = async () => {
    if (!user || !db) return;
    try {
      const q = query(
        collection(db, 'advisor_sessions'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      
      const sharedQ = query(
        collection(db, 'advisor_sessions'),
        where('sharedWithEmail', '==', user.email),
        orderBy('createdAt', 'desc')
      );

      const [snapshot, sharedSnapshot] = await Promise.all([getDocs(q), getDocs(sharedQ)]);
      
      const sessions: SavedSession[] = [];
      snapshot.forEach(doc => {
        sessions.push({ id: doc.id, ...doc.data() } as SavedSession);
      });
      
      sharedSnapshot.forEach(doc => {
        // Only add if not already in the list (in case user shared with themselves)
        if (!sessions.find(s => s.id === doc.id)) {
          sessions.push({ id: doc.id, ...doc.data(), isSharedWithMe: true } as SavedSession & { isSharedWithMe?: boolean });
        }
      });
      
      // Sort combined sessions by date (updatedAt if available, else createdAt)
      sessions.sort((a, b) => {
        const dateA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const dateB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return dateB - dateA;
      });
      
      setSavedSessions(sessions);
    } catch (err) {
      console.error("Error fetching saved sessions:", err);
    }
  };

  const handleSaveSession = async () => {
    if (!user || !db || !sessionName.trim() || messages.length <= 1) return;
    
    setIsSaving(true);
    try {
      const docRef = await addDoc(collection(db, 'advisor_sessions'), {
        userId: user.uid,
        name: sessionName.trim(),
        messages: sanitizeForFirestore(messages),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      setCurrentSessionId(docRef.id);
      setIsSaveModalOpen(false);
      setSessionName('');
      await fetchSavedSessions();
    } catch (err) {
      console.error("Error saving session:", err);
      setError("Failed to save session. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRenameSession = async () => {
    if (!user || !db || !currentSessionId || !renameValue.trim()) return;

    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'advisor_sessions', currentSessionId), {
        name: renameValue.trim(),
        updatedAt: serverTimestamp()
      });

      setSavedSessions(prev => prev.map(s => 
        s.id === currentSessionId ? { ...s, name: renameValue.trim() } : s
      ));
      setIsRenameModalOpen(false);
      setRenameValue('');
    } catch (err) {
      console.error("Error renaming session:", err);
      setError("Failed to rename session.");
    } finally {
      setIsSaving(false);
    }
  };

  const openRenameModal = () => {
    if (activeSession) {
      setRenameValue(activeSession.name);
      setIsRenameModalOpen(true);
    }
  };

  const handleDeleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (!user || !db || !window.confirm('Are you sure you want to delete this session?')) return;
    
    setIsDeleting(sessionId);
    try {
      await deleteDoc(doc(db, 'advisor_sessions', sessionId));
      if (currentSessionId === sessionId) {
        startNewSession();
      }
      await fetchSavedSessions();
    } catch (err) {
      console.error("Error deleting session:", err);
      setError("Failed to delete session.");
    } finally {
      setIsDeleting(null);
    }
  };

  const openShareModal = (e: React.MouseEvent, session: SavedSession) => {
    e.stopPropagation();
    setSessionToShare(session);
    setShareEmail(session.sharedWithEmail || '');
    setIsShareModalOpen(true);
  };

  const handleShareSession = async () => {
    if (!user || !db || !sessionToShare || !shareEmail.trim()) return;
    
    setIsSharing(true);
    try {
      await updateDoc(doc(db, 'advisor_sessions', sessionToShare.id), {
        sharedWithEmail: shareEmail.trim().toLowerCase()
      });
      setIsShareModalOpen(false);
      setSessionToShare(null);
      setShareEmail('');
      await fetchSavedSessions();
    } catch (err) {
      console.error("Error sharing session:", err);
      setError("Failed to share session. Please try again.");
    } finally {
      setIsSharing(false);
    }
  };

  const handleRemoveShare = async () => {
    if (!user || !db || !sessionToShare) return;
    
    setIsSharing(true);
    try {
      await updateDoc(doc(db, 'advisor_sessions', sessionToShare.id), {
        sharedWithEmail: null
      });
      setIsShareModalOpen(false);
      setSessionToShare(null);
      setShareEmail('');
      await fetchSavedSessions();
    } catch (err) {
      console.error("Error removing share:", err);
      setError("Failed to remove share. Please try again.");
    } finally {
      setIsSharing(false);
    }
  };

  const loadSession = (session: SavedSession) => {
    setMessages(session.messages);
    setCurrentSessionId(session.id);
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }

    if (searchQuery.trim()) {
      const queryLower = searchQuery.toLowerCase();
      const firstMatchIdx = session.messages.findIndex(m => 
        m.text.toLowerCase().includes(queryLower)
      );
      if (firstMatchIdx !== -1) {
        setTimeout(() => {
          const matchedElement = document.getElementById(`msg-bubble-${firstMatchIdx}`);
          if (matchedElement) {
            matchedElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            // Add a vibrant ring pulse that lasts for 3 seconds
            matchedElement.classList.add('ring-4', 'ring-amber-500', 'ring-offset-2', 'scale-[1.01]', 'duration-500');
            setTimeout(() => {
              matchedElement.classList.remove('ring-4', 'ring-amber-500', 'ring-offset-2', 'scale-[1.01]');
            }, 3000);
          }
        }, 200);
      }
    }
  };

  const startNewSession = () => {
    setMessages([
      {
        role: 'model',
        text: "Hello! I'm your AI Family Financial Advisor. Ask me anything about your assets, debts, stocks, insurance, or estate planning scenarios—I'll accompany every analysis with interactive, colorful graphs and structured financial tables tailored to your records."
      }
    ]);
    setCurrentSessionId(null);
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  };

  if (!user?.isPremium) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <PremiumModal 
          isOpen={showPremiumModal} 
          onClose={() => setShowPremiumModal(false)} 
          featureName="AI Advisor"
        />
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 flex flex-col items-center">
          <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mb-6">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-3xl font-bold text-slate-900 mb-4">Premium Feature</h2>
          <p className="text-lg text-slate-600 max-w-lg mb-8">
            The AI Family Financial Advisor is available exclusively to Premium members. Upgrade your account to ask scenario-based questions and get personalized insights based on your financial data.
          </p>
          <button 
            onClick={() => setShowPremiumModal(true)}
            className="px-8 py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2"
          >
            <Sparkles className="w-5 h-5" />
            Upgrade to Premium
          </button>
        </div>
      </div>
    );
  }

  const handleSend = async (overridePrompt?: string) => {
    const textToSend = (overridePrompt ?? input).trim();
    if (!textToSend || isLoading) return;

    if (user?.isDemo) {
      const userMessageCount = messages.filter(m => m.role === 'user').length;
      if (userMessageCount >= 1) {
        setError("Demo mode is limited to 1 question. Please sign in to continue using the AI Advisor.");
        return;
      }
    }

    if (!overridePrompt) {
      setInput('');
    }
    const newMessages: AdvisorMessage[] = [...messages, { role: 'user', text: textToSend }];
    setMessages(newMessages);
    setIsLoading(true);
    setError(null);

    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
      const apiResponse = await fetch(`${apiBase}/api/advisor/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.map(m => ({ role: m.role, text: m.text })),
          userMessage: textToSend,
          records,
        }),
      });

      const contentType = apiResponse.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'The AI Advisor backend service (/api/advisor/chat) is not running on this host. If deployed on Render, deploy as a Node Web Service (start command: npm start) with GEMINI_API_KEY configured rather than a Static Site.'
        );
      }

      const payload = await apiResponse.json();
      if (!apiResponse.ok) {
        throw new Error(payload?.error || 'Failed to generate advisor response.');
      }

      if (payload?.text) {
        const aiMessage: AdvisorMessage = {
          role: 'model',
          text: payload.text,
          ...(payload.visualData ? { visualData: payload.visualData as AdvisorVisualData } : {}),
        };
        const fullUpdatedMessages: AdvisorMessage[] = [...newMessages, aiMessage];
        setMessages(fullUpdatedMessages);

        // If currently in an active saved session, automatically update the session in Firestore
        if (currentSessionId && user && db) {
          setIsAutoSaving(true);
          try {
            await updateDoc(doc(db, 'advisor_sessions', currentSessionId), {
              messages: sanitizeForFirestore(fullUpdatedMessages),
              updatedAt: serverTimestamp()
            });

            // Keep local savedSessions state synchronized
            setSavedSessions(prev => prev.map(s => 
              s.id === currentSessionId 
                ? { ...s, messages: fullUpdatedMessages, updatedAt: new Date() } 
                : s
            ));
          } catch (updateErr) {
            console.error("Error auto-updating saved session with follow-up message:", updateErr);
          } finally {
            setTimeout(() => setIsAutoSaving(false), 800);
          }
        }
      } else {
        throw new Error("No response received from the AI.");
      }
    } catch (err: any) {
      console.error("Error generating AI response:", err);
      setError(err?.message || "Sorry, I encountered an error while processing your request. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const logoUrl = settings.logoUrl || "/Copilot_NextSteps(EPS).jpg";

  const handleExportWord = async () => {
    const exportName = activeSession?.name || 'Financial_Advisor_Session';
    
    let htmlContent = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <title>${exportName}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #1e293b; }
          .message { margin-bottom: 24px; }
          .user { color: #4f46e5; font-weight: bold; }
          .ai { color: #0f172a; font-weight: bold; }
          .content { margin-top: 6px; }
          table.fin-table { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 13px; }
          table.fin-table th { background-color: #4f46e5; color: #ffffff; padding: 8px 10px; border: 1px solid #cbd5e1; }
          table.fin-table td { padding: 7px 10px; border: 1px solid #e2e8f0; }
          .row-total td { background-color: #f1f5f9; font-weight: bold; }
          .row-positive td { background-color: #ecfdf5; color: #065f46; }
          .row-warning td { background-color: #fffbeb; color: #92400e; }
          .row-negative td { background-color: #fff1f2; color: #9f1239; }
          .metrics-table { width: 100%; border-collapse: collapse; margin: 12px 0; }
          .metrics-table td { border: 1px solid #cbd5e1; padding: 10px; background: #f8fafc; }
          .metric-label { font-size: 11px; color: #64748b; }
          .metric-val { font-size: 16px; font-weight: bold; color: #312e81; }
        </style>
      </head>
      <body>
    `;

    if (logoUrl) {
      htmlContent += `<img src="${logoUrl}" height="60" /><br/><br/>`;
    }

    htmlContent += `
      <h1>AI Advisor Session: ${exportName}</h1>
      <p>Generated for ${user?.displayName} on ${new Date().toLocaleDateString()}</p>
      <hr />
    `;

    for (const msg of messages) {
      const roleName = msg.role === 'user' ? 'You' : 'AI Advisor';
      const roleClass = msg.role === 'user' ? 'user' : 'ai';
      const parsedText = await marked.parse(msg.text);
      
      let visualsHtml = '';
      if (msg.visualData) {
        const vd = msg.visualData;
        if (vd.summaryHeadline) {
          visualsHtml += `<h3>${vd.summaryHeadline}</h3>`;
        }
        if (vd.metrics && vd.metrics.length > 0) {
          visualsHtml += `<table class="metrics-table"><tr>`;
          for (const m of vd.metrics) {
            visualsHtml += `<td><div class="metric-label">${m.label}</div><div class="metric-val">${m.value}</div>${m.subtext ? `<div class="metric-label">${m.subtext}</div>` : ''}</td>`;
          }
          visualsHtml += `</tr></table>`;
        }
        if (vd.charts && vd.charts.length > 0) {
          for (const chart of vd.charts) {
            const series = chart.series?.length ? chart.series : [{ dataKey: 'value' as const, label: 'Value' }];
            visualsHtml += `<h4>Chart Data: ${chart.title}</h4>`;
            visualsHtml += `<table class="fin-table"><thead><tr><th align="left">Category</th>`;
            for (const s of series) {
              visualsHtml += `<th align="right">${s.label}</th>`;
            }
            visualsHtml += `</tr></thead><tbody>`;
            for (const pt of chart.data || []) {
              visualsHtml += `<tr><td>${pt.name}</td>`;
              for (const s of series) {
                const rawVal = Number((pt as any)[s.dataKey] ?? pt.value ?? 0);
                visualsHtml += `<td align="right">${formatVisualValue(rawVal, chart.valueFormat)}</td>`;
              }
              visualsHtml += `</tr>`;
            }
            visualsHtml += `</tbody></table>`;
            if (chart.insight) {
              visualsHtml += `<p><em>Key Insight: ${chart.insight}</em></p>`;
            }
          }
        }
        if (vd.tables && vd.tables.length > 0) {
          for (const tbl of vd.tables) {
            visualsHtml += `<h4>${tbl.title}</h4>`;
            visualsHtml += `<table class="fin-table"><thead><tr>`;
            for (const col of tbl.columns) {
              visualsHtml += `<th align="${col.align || 'left'}">${col.label}</th>`;
            }
            visualsHtml += `</tr></thead><tbody>`;
            for (const row of tbl.rows) {
              const rowCls = row.highlight && row.highlight !== 'none' ? `row-${row.highlight}` : '';
              visualsHtml += `<tr class="${rowCls}">`;
              tbl.columns.forEach((col, cIdx) => {
                visualsHtml += `<td align="${col.align || 'left'}">${row.cells?.[cIdx] ?? '—'}</td>`;
              });
              visualsHtml += `</tr>`;
            }
            visualsHtml += `</tbody></table>`;
            if (tbl.footnote) {
              visualsHtml += `<p style="font-size:11px;color:#64748b;">${tbl.footnote}</p>`;
            }
          }
        }
      }

      htmlContent += `
        <div class="message">
          <div class="${roleClass}">${roleName}:</div>
          <div class="content">${parsedText}${visualsHtml}</div>
        </div>
      `;
    }

    htmlContent += `</body></html>`;

    const blob = new Blob(['\ufeff', htmlContent], {
      type: 'application/msword'
    });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exportName.replace(/\s+/g, '_')}_Session.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto h-[calc(100vh-8rem)] flex gap-6 print:h-auto print:block">
      {/* Sidebar for Saved Sessions */}
      <div className={cn(
        "bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col transition-all duration-300 overflow-hidden print:hidden",
        isSidebarOpen ? "w-64 md:w-80 opacity-100" : "w-0 opacity-0 md:w-0 border-0"
      )}>
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-indigo-600" />
            Saved Sessions
          </h3>
          <button onClick={() => setIsSidebarOpen(false)} className="p-1 hover:bg-slate-200 rounded-lg text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 border-b border-slate-100 space-y-3">
          <button 
            onClick={startNewSession}
            className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-50 text-indigo-700 rounded-xl font-medium hover:bg-indigo-100 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
          
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved chats..."
              className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Sessions List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {savedSessions.length === 0 ? (
            <div className="text-center py-8 px-4 text-slate-400 text-sm">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
              No saved sessions yet.
            </div>
          ) : (
            savedSessions.map((session) => {
              const matched = isSessionMatched(session);
              return (
                <div
                  key={session.id}
                  onClick={() => loadSession(session)}
                  className={cn(
                    "w-full text-left p-3 rounded-xl transition-all duration-200 flex items-center justify-between group relative cursor-pointer",
                    currentSessionId === session.id 
                      ? "bg-indigo-50/90 text-indigo-900 font-medium border border-indigo-200/80 shadow-sm" 
                      : matched 
                        ? "bg-amber-50/70 border border-amber-300/80 text-amber-950 shadow-sm" 
                        : "hover:bg-slate-50 text-slate-700 border border-transparent"
                  )}
                >
                  <div className="flex items-center gap-3 overflow-hidden flex-1 min-w-0 pr-2">
                    <MessageSquare className={cn(
                      "w-4 h-4 shrink-0 transition-colors", 
                      currentSessionId === session.id 
                        ? "text-indigo-600" 
                        : matched 
                          ? "text-amber-600" 
                          : "text-slate-400 group-hover:text-indigo-600"
                    )} />
                    <div className="overflow-hidden flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5 w-full">
                        <p className={cn(
                          "font-medium truncate pr-14", 
                          matched ? "text-amber-950 font-bold" : "text-slate-900"
                        )}>
                          {session.name}
                        </p>
                        {matched && (
                          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-md self-center">
                            Match
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span className="truncate">
                          {session.updatedAt?.toDate 
                            ? `Updated ${session.updatedAt.toDate().toLocaleDateString()}` 
                            : session.createdAt?.toDate 
                            ? session.createdAt.toDate().toLocaleDateString() 
                            : 'Just now'}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-[11px] text-slate-400">{session.messages.length} msgs</span>
                        {(session as any).isSharedWithMe && (
                          <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[10px] font-medium">Shared with me</span>
                        )}
                        {session.sharedWithEmail && !(session as any).isSharedWithMe && (
                          <span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded text-[10px] font-medium">Shared</span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Actions (only for owner) */}
                  {!(session as any).isSharedWithMe && (
                    <div className={cn(
                      "absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pl-4",
                      currentSessionId === session.id 
                        ? "bg-gradient-to-l from-indigo-50 via-indigo-50 to-transparent"
                        : matched
                          ? "bg-gradient-to-l from-amber-50 via-amber-50 to-transparent"
                          : "bg-gradient-to-l from-white via-white to-transparent"
                    )}>
                      <button
                        onClick={(e) => openShareModal(e, session)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Share session"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => handleDeleteSession(e, session.id)}
                        disabled={isDeleting === session.id}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                        title="Delete session"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative print:border-none print:shadow-none">
        
        {/* Print Header (Only visible when printing) */}
        <div className="hidden print:block mb-8 border-b border-slate-200 pb-4">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-slate-900">
              AI Advisor Session: {activeSession?.name || 'Financial Advisor Session'}
            </h1>
            <img 
              src={logoUrl} 
              alt="Next Steps Logo" 
              className="h-[60px] w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <p className="text-slate-500">Generated for {user?.displayName} on {new Date().toLocaleDateString()}</p>
        </div>

        {/* Header */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-3">
            {!isSidebarOpen && (
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 hover:bg-slate-200 rounded-lg text-slate-500 transition-colors"
                title="View Saved Sessions"
              >
                <History className="w-5 h-5" />
              </button>
            )}
            <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-white shrink-0">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">AI Financial Advisor</h2>
                {activeSession && (
                  <span className="inline-flex items-center gap-1 text-xs bg-indigo-100/80 text-indigo-800 font-semibold px-2.5 py-0.5 rounded-full border border-indigo-200/60 max-w-[200px] sm:max-w-[300px] truncate">
                    <History className="w-3 h-3 text-indigo-600 shrink-0" />
                    <span className="truncate">{activeSession.name}</span>
                  </span>
                )}
                {isAutoSaving && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-semibold animate-pulse">
                    <RefreshCw className="w-3 h-3 animate-spin" /> Auto-saving...
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {activeSession ? 'Continuing active saved session (Follow-ups auto-saved)' : 'Personalized insights & scenario modeling'}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {activeSession ? (
              <>
                <button
                  onClick={openRenameModal}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-sm transition-colors"
                  title="Rename this saved session"
                >
                  <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden md:inline">Rename</span>
                </button>
                <button
                  onClick={startNewSession}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50 border border-indigo-200 rounded-lg text-xs sm:text-sm font-semibold text-indigo-700 hover:bg-indigo-100 shadow-sm transition-colors"
                  title="Start a new chat session"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Chat</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsSaveModalOpen(true)}
                disabled={messages.length <= 1}
                className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-colors"
                title="Save this session"
              >
                <Save className="w-4 h-4" />
                <span className="hidden sm:inline">Save Session</span>
              </button>
            )}

            <button
              onClick={handleExportWord}
              disabled={messages.length <= 1}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-colors"
              title="Export to Word (.doc)"
            >
              <FileText className="w-4 h-4 text-indigo-600" />
              <span className="hidden sm:inline">Word</span>
            </button>
            <button
              onClick={handlePrint}
              disabled={messages.length <= 1}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-colors"
              title="Print / Save as PDF"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">PDF / Print</span>
            </button>
          </div>
        </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-slate-50/50 print:overflow-visible print:bg-white print:p-0">
        {messages.map((msg, idx) => {
          const isBubbleMatched = searchQuery.trim() !== '' && msg.text.toLowerCase().includes(searchQuery.toLowerCase());
          return (
            <div 
              id={`msg-bubble-${idx}`}
              key={idx} 
              className={cn(
                "flex gap-4 print:gap-2 print:mb-6 rounded-2xl transition-all duration-300 p-2", 
                msg.role === 'user' ? "flex-row-reverse print:flex-row" : "",
                isBubbleMatched ? "bg-amber-50/60 border border-amber-200 shadow-[0_4px_16px_rgba(245,158,11,0.08)] ring-4 ring-amber-400/20" : "border border-transparent"
              )}
            >
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 print:hidden",
                msg.role === 'user' ? "bg-slate-200 text-slate-600" : "bg-indigo-100 text-indigo-600"
              )}>
                {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
              </div>
              
              {/* Print-only labels */}
              <div className="hidden print:block font-bold text-slate-900 w-24 shrink-0">
                {msg.role === 'user' ? 'You:' : 'AI Advisor:'}
              </div>

              <div className={cn(
                "rounded-2xl px-5 py-4 print:max-w-none print:p-0 print:rounded-none print:border-none print:bg-transparent print:text-slate-900 print:shadow-none",
                msg.role === 'user' 
                  ? cn("max-w-[80%] bg-indigo-600 text-white rounded-tr-none", isBubbleMatched ? "bg-indigo-700 ring-2 ring-amber-300" : "") 
                  : cn(
                      msg.visualData ? "w-full max-w-[94%]" : "max-w-[85%]",
                      "bg-white border border-slate-200 text-slate-800 rounded-tl-none shadow-xs",
                      isBubbleMatched ? "bg-amber-50/30 border-amber-300" : ""
                    )
              )}>
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{highlightMatchedText(msg.text, searchQuery)}</p>
                ) : (
                  <>
                    <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-headings:text-slate-900 prose-a:text-indigo-600 prose-table:text-xs prose-th:bg-slate-50 prose-th:px-3 prose-th:py-2 prose-td:px-3 prose-td:py-2 print:prose-slate print:prose-a:text-slate-900">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                    </div>
                    {msg.visualData && (
                      <AdvisorVisuals visualData={msg.visualData} messageIndex={idx} />
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}

        {/* Quick Visual Prompt Suggestions when starting a new conversation */}
        {messages.length === 1 && !isLoading && (
          <div className="pl-12 pr-2 print:hidden">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Try a visual financial breakdown powered by your records
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-4xl">
              {STARTER_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleSend(item.prompt)}
                    className={cn(
                      "text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer",
                      item.accent
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-snug">{item.title}</p>
                      <p className="text-xs opacity-80 mt-0.5 line-clamp-2">{item.prompt}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {isLoading && (
          <div className="flex gap-4 p-2">
            <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center flex-shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none px-5 py-4 shadow-xs w-full max-w-xl space-y-3">
              <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin" />
                <span>Analyzing your financial records and generating charts &amp; tables...</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                <div className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                <div className="h-12 rounded-lg bg-slate-100 animate-pulse" />
              </div>
              <div className="h-28 rounded-xl bg-slate-100 animate-pulse" />
            </div>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 p-3 rounded-lg text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-slate-200 bg-white print:hidden">
        <div className="flex gap-3 items-end">
          <div className="flex-1 relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              rows={3}
              placeholder={activeSession ? `Ask a follow-up question in "${activeSession.name}"... (Shift + Enter for new line)` : "Ask about your financial data, projections, or estate scenarios... (Shift + Enter for new line)"}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:bg-white transition-all resize-y min-h-[72px] max-h-48 overflow-y-auto custom-scrollbar text-sm sm:text-base leading-relaxed"
              disabled={isLoading}
            />
          </div>
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || isLoading}
            className="px-5 py-3.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center shadow-sm shrink-0 mb-1 cursor-pointer"
            title="Send question (Enter)"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-500 mt-2 px-1">
          {activeSession ? (
            <span className="text-indigo-700 font-medium">
              Continuing saved session: <strong className="text-slate-800 font-semibold">{activeSession.name}</strong> · Follow-up answers and visuals are saved automatically.
            </span>
          ) : (
            <p className="text-xs text-slate-400">
              AI Advisor provides educational guidance, interactive charts, and tables based on your uploaded financial data, not formal legal or tax advice.
            </p>
          )}
          <div className="flex items-center gap-3 self-end sm:self-auto text-[11px] text-slate-400">
            <span>Shift + Enter for new line · Enter to send</span>
            {activeSession && (
              <button 
                onClick={startNewSession}
                className="text-xs text-indigo-600 hover:text-indigo-800 underline font-medium cursor-pointer"
              >
                Start New Chat
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Save Modal */}
      {isSaveModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Save className="w-5 h-5 text-indigo-600" />
                Save Session
              </h3>
              <button onClick={() => setIsSaveModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-slate-600 text-sm">
                Give this session a name so you can refer back to these questions and continue asking additional questions anytime later.
              </p>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Session Name</label>
                <input
                  type="text"
                  value={sessionName}
                  onChange={(e) => setSessionName(e.target.value)}
                  placeholder="e.g., Estate Tax & Trust Strategy"
                  className="w-full px-4 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveSession()}
                />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button
                onClick={() => setIsSaveModalOpen(false)}
                className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSession}
                disabled={!sessionName.trim() || isSaving}
                className="px-6 py-2 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm"
              >
                {isSaving ? 'Saving...' : 'Save Session'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {isRenameModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-indigo-600" />
                Rename Session
              </h3>
              <button onClick={() => setIsRenameModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-slate-600 text-sm">
                Update the title of this saved session.
              </p>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Session Name</label>
                <input
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  placeholder="e.g., Updated Financial Strategy"
                  className="w-full px-4 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleRenameSession()}
                />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button
                onClick={() => setIsRenameModalOpen(false)}
                className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRenameSession}
                disabled={!renameValue.trim() || isSaving}
                className="px-6 py-2 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm"
              >
                {isSaving ? 'Updating...' : 'Update Name'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {isShareModalOpen && sessionToShare && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Share2 className="w-5 h-5 text-indigo-600" />
                Share Session
              </h3>
              <button onClick={() => setIsShareModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-slate-600 text-sm">
                Share this session with your significant loved one so they can read the advice. They will need to sign in with this Google Account email address.
              </p>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Google Account Email</label>
                <input
                  type="email"
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  placeholder="loved.one@gmail.com"
                  className="w-full px-4 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleShareSession()}
                />
              </div>
              
              {sessionToShare.sharedWithEmail && (
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-indigo-900">Currently shared with:</p>
                    <p className="text-sm text-indigo-700">{sessionToShare.sharedWithEmail}</p>
                  </div>
                  <button
                    onClick={handleRemoveShare}
                    disabled={isSharing}
                    className="text-xs font-medium text-red-600 hover:text-red-700 px-3 py-1.5 bg-white rounded-lg border border-red-200 hover:bg-red-50 transition-colors"
                  >
                    Remove Access
                  </button>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button
                onClick={() => setIsShareModalOpen(false)}
                className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleShareSession}
                disabled={!shareEmail.trim() || isSharing || shareEmail === sessionToShare.sharedWithEmail}
                className="px-6 py-2 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {isSharing ? 'Saving...' : 'Share Access'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
