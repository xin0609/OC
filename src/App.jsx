import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, serverTimestamp 
} from 'firebase/firestore';
import { 
  getAuth, signInAnonymously, onAuthStateChanged, browserLocalPersistence, setPersistence
} from 'firebase/auth';
import { 
  User, Users, Heart, Flower, Package, Skull, Trash2, Copy, Save, PlusCircle, 
  LayoutList, Cloud, Loader2, Edit, X, ChevronDown, ChevronUp, 
  CheckCircle, Folder, Clock, AlertCircle, Shirt, AtSign
} from 'lucide-react';

// --- 設定區：請填入你的 Firebase Config ---
// 如果你要放上 GitHub 公開，建議之後學習使用環境變數 (.env)
// 但現在為了方便，你可以先直接填入
const firebaseConfig = {
  apiKey: "AIzaSyBfmjel5_9urU9HssDSUBXgf1fP-Y9bDlA",
  authDomain: "chiu-oc-sheets.firebaseapp.com",
  projectId: "chiu-oc-sheets",
  storageBucket: "chiu-oc-sheets.firebasestorage.app",
  messagingSenderId: "794880341178",
  appId: "1:794880341178:web:85d61422fb69158641fe83"
};

// 初始化 Firebase
// 增加防呆：如果沒有填 Key 就不初始化，避免報錯
let app, auth, db;
try {
  if (firebaseConfig.apiKey !== "請貼上你的API_KEY") {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
} catch (e) {
  console.error("Firebase 初始化失敗，請檢查 Config", e);
}

const COLLECTION_NAME = 'oc_sheets_production'; 

// --- 樣式注入器 (讓 Tailwind CSS 生效) ---
const TailwindInjector = () => (
  <style dangerouslySetInnerHTML={{__html: `
    @import url('https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css');
    .animate-fade-in { animation: fadeIn 0.5s ease-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
  `}} />
);

// --- 輔助功能 ---
const copyToClipboard = (text) => {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => alert('已複製內容！')).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
};
const fallbackCopy = (text) => {
  const textArea = document.createElement("textarea");
  textArea.value = text;
  document.body.appendChild(textArea);
  textArea.select();
  try { document.execCommand('copy'); alert('已複製內容！'); } catch (err) { alert('複製失敗'); }
  document.body.removeChild(textArea);
};

// --- 元件 ---
const SettingBox = ({ type, content }) => {
  if (!content) return null;
  const isFemale = type === 'female';
  const styles = isFemale 
    ? { bg: 'bg-pink-50', border: 'border-pink-200', text: 'text-pink-700', label: '女人設 (Female)', icon: <Heart size={14} className="mr-1"/> }
    : { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', label: '男人設 (Male)', icon: <User size={14} className="mr-1"/> };

  return (
    <div className={`relative rounded-lg border ${styles.border} ${styles.bg} p-3 group`}>
      <div className="flex justify-between items-center mb-2">
        <span className={`text-xs font-bold ${styles.text} flex items-center px-2 py-1 bg-white/60 rounded border ${styles.border.replace('200', '100')}`}>{styles.icon} {styles.label}</span>
        <button onClick={(e) => { e.stopPropagation(); copyToClipboard(content); }} className="flex items-center gap-1 text-xs bg-white hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 border border-slate-200 hover:border-indigo-200 px-2 py-1 rounded shadow-sm transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"><Copy size={12} /> 複製設定</button>
      </div>
      <p className="text-slate-700 whitespace-pre-wrap font-mono text-sm leading-relaxed pl-1">{content}</p>
    </div>
  );
};

const ProfileCard = ({ profile, user, onEdit, onDelete, onCopyFull }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isOwner = user && profile.ownerId === user.uid;
  const getTypeIcon = (t) => t==='1girl'?<User className="text-pink-500"/>:t==='1boy'?<User className="text-blue-500"/>:<Users className="text-purple-500"/>;
  const getHeaderStyle = (t) => t==='1girl'?'bg-pink-50 border-pink-100':t==='1boy'?'bg-blue-50 border-blue-100':'bg-purple-50 border-purple-100';

  const renderDualPref = (label, valA, valB, isCouple) => {
    if (!valA && !valB) return null;
    return (
      <div className="text-sm">
        <span className="text-slate-400 block text-xs font-medium mb-0.5">{label}</span>
        <div className="text-slate-700 bg-slate-50 p-2 rounded border border-slate-100">
          {isCouple ? (<div className="flex flex-col sm:flex-row sm:gap-4 gap-1">{valA && <span className="flex-1 border-b sm:border-b-0 sm:border-r border-slate-200 pb-1 sm:pb-0 sm:pr-2"><span className="text-xs text-pink-500 font-bold mr-1">女:</span>{valA}</span>}{valB && <span className="flex-1"><span className="text-xs text-blue-500 font-bold mr-1">男:</span>{valB}</span>}</div>) : <span>{valA}</span>}
        </div>
      </div>
    );
  };

  return (
    <div className={`bg-white rounded-xl shadow-sm border overflow-hidden transition-all duration-300 ${isOwner ? 'border-indigo-100 ring-1 ring-indigo-50' : 'border-slate-100'} ${isExpanded ? 'shadow-md ring-1 ring-slate-200' : 'hover:shadow-md'}`}>
      <div onClick={() => setIsExpanded(!isExpanded)} className={`p-4 flex justify-between items-center border-b cursor-pointer transition-colors select-none ${getHeaderStyle(profile.type)}`}>
        <div className="flex items-center gap-3 flex-1 overflow-hidden">
          <div className="p-2 rounded-full bg-white shadow-sm flex-shrink-0">{getTypeIcon(profile.type)}</div>
          <div className="min-w-0">
            <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2 truncate">{profile.charName}{isOwner && <span className="text-[10px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-full border border-indigo-200 flex-shrink-0">Me</span>}</h3>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate"><span className="truncate font-medium text-slate-600">By: {profile.creatorName}</span></div>
          </div>
        </div>
        <div className="flex items-center gap-1 ml-2 flex-shrink-0">
          <div className="flex bg-white/60 rounded-lg p-1 mr-1" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => onCopyFull(profile)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition"><Copy size={16} /></button>
            {isOwner && <><button onClick={() => onEdit(profile)} className="p-1.5 text-slate-400 hover:text-teal-600 hover:bg-teal-50 rounded transition"><Edit size={16} /></button><button onClick={() => onDelete(profile)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition"><Trash2 size={16} /></button></>}
          </div>
          <div className="text-slate-400 p-1">{isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}</div>
        </div>
      </div>
      {isExpanded && (
        <div className="p-5 space-y-4 bg-white animate-fade-in">
          {profile.threadsAccount && (<div className="flex items-center gap-2 text-sm text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-100 mb-2"><AtSign size={14} className="text-slate-400"/><span>Threads: <a href={`https://www.threads.net/${profile.threadsAccount.replace('@','')}`} target="_blank" rel="noopener noreferrer" className="font-medium text-indigo-600 hover:underline" onClick={e=>e.stopPropagation()}>{profile.threadsAccount}</a></span></div>)}
          {(profile.type === '1girl' || profile.type === '1couple') && <SettingBox type="female" content={profile.femaleSettings} />}
          {(profile.type === '1boy' || profile.type === '1couple') && <SettingBox type="male" content={profile.maleSettings} />}
          {profile.type === '1couple' && <div className="text-sm"><span className="inline-block px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 text-purple-700 mb-1">定情物</span><p className="text-slate-700 pl-2 border-l-2 border-purple-200">{profile.token || '(無)'}</p></div>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
             {renderDualPref('喜歡的衣著/色', profile.clothingAndColor, profile.clothingAndColorB, profile.type === '1couple')}
             {renderDualPref('喜歡的花/色', profile.flowerAndColor, profile.flowerAndColorB, profile.type === '1couple')}
             {renderDualPref('喜歡的物品', profile.favoriteItem, profile.favoriteItemB, profile.type === '1couple')}
             {profile.horrorTheme && <div className="text-sm md:col-span-3"><span className="text-slate-400 block text-xs font-medium mb-0.5">獵奇主題接受度</span><span className="text-slate-700">{profile.horrorTheme}</span></div>}
          </div>
        </div>
      )}
    </div>
  );
};

const AuthorGroup = ({ authorName, threadsAccount, profiles, user, onEdit, onDelete, onCopyFull }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="bg-slate-50 rounded-xl p-1 border border-slate-200">
      <div className="flex items-center justify-between p-3 cursor-pointer hover:bg-slate-100 rounded-lg transition-colors select-none" onClick={() => setIsOpen(!isOpen)}>
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-10 h-10 flex-shrink-0 rounded-full bg-white border border-indigo-100 flex items-center justify-center text-indigo-600 font-bold shadow-sm">{authorName.charAt(0).toUpperCase()}</div>
          <div className="min-w-0"><h3 className="font-bold text-slate-700 truncate">{authorName}</h3><div className="flex items-center gap-2 text-xs text-slate-500"><span className="bg-white px-1.5 py-0.5 rounded border border-slate-200 flex items-center"><AtSign size={10} className="mr-0.5"/> {threadsAccount}</span><span className="whitespace-nowrap">{profiles.length} 份投稿</span></div></div>
        </div>
        <div className="text-slate-400 mr-2 flex-shrink-0">{isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</div>
      </div>
      {isOpen && <div className="grid grid-cols-1 gap-3 p-2 pt-0 border-t border-slate-100 mt-2">{profiles.map(p => (<ProfileCard key={p.id} profile={p} user={user} onEdit={onEdit} onDelete={onDelete} onCopyFull={onCopyFull} />))}</div>}
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('form'); 
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [viewMode, setViewMode] = useState('latest');
  const [errorMsg, setErrorMsg] = useState('');
  const initialFormState = { creatorName: '', threadsAccount: '', type: '1girl', charName: '', femaleSettings: '', maleSettings: '', token: '', clothingAndColor: '', flowerAndColor: '', favoriteItem: '', clothingAndColorB: '', flowerAndColorB: '', favoriteItemB: '', horrorTheme: '' };
  const [formData, setFormData] = useState(initialFormState);

  const attemptLogin = async () => {
    if (!auth) return;
    setAuthLoading(true); setErrorMsg('');
    try { await setPersistence(auth, browserLocalPersistence).catch(()=>{}); await signInAnonymously(auth); } 
    catch (err) { console.error(err); setErrorMsg(err.message || '連線失敗'); } 
    finally { setAuthLoading(false); }
  };

  useEffect(() => { let m=true; attemptLogin(); const un=auth?onAuthStateChanged(auth, u=>{if(m){setUser(u);setAuthLoading(false);if(u)setErrorMsg('');}}):()=>{}; return ()=>{m=false;un()}; }, []);
  useEffect(() => {
    if (!user || !db) return;
    const un = onSnapshot(collection(db, COLLECTION_NAME), s => {
      const ps = s.docs.map(d=>({id:d.id,...d.data()}));
      ps.sort((a,b)=>(b.updatedAt?.seconds||b.createdAt?.seconds||0)-(a.updatedAt?.seconds||a.createdAt?.seconds||0));
      setProfiles(ps); setLoading(false);
    }, e => { console.error(e); setErrorMsg("讀取錯誤"); setLoading(false); });
    return () => un();
  }, [user]);

  const groupedProfiles = useMemo(() => {
    const g={}; profiles.forEach(p=>{const k=`${(p.creatorName||'').trim()}_${(p.threadsAccount||'').trim()}`; if(!g[k])g[k]={id:k,authorName:p.creatorName||'未命名',threadsAccount:p.threadsAccount,profiles:[]}; g[k].profiles.push(p);});
    return Object.values(g).sort((a,b)=>(b.profiles[0]?.createdAt?.seconds||0)-(a.profiles[0]?.createdAt?.seconds||0));
  }, [profiles]);

  const handleInputChange = (e) => setFormData(p => ({ ...p, [e.target.name]: e.target.value }));
  const handleEdit = (p) => { if(!user||p.ownerId!==user.uid){alert('只能編輯自己的！');return;} setFormData(p); setEditingId(p.id); setActiveTab('form'); setShowSuccessMessage(false); window.scrollTo({top:0,behavior:'smooth'}); };
  const handleCancelEdit = () => { setEditingId(null); setFormData(p=>({...initialFormState,creatorName:p.creatorName,threadsAccount:p.threadsAccount})); setShowSuccessMessage(false); };
  
  const handleFormSubmit = async (e, redir) => {
    e.preventDefault(); if(!user){alert('未連線');return;}
    if(!formData.creatorName.trim()||!formData.threadsAccount.trim()){alert('請填寫名字與Threads');return;}
    setSubmitting(true); setShowSuccessMessage(false);
    const d = {...formData};
    if(d.type!=='1couple'){d.clothingAndColorB='';d.flowerAndColorB='';d.favoriteItemB='';}
    if(d.type==='1girl'){d.maleSettings='';d.token='';}else if(d.type==='1boy'){d.femaleSettings='';d.token='';}
    try {
      const col = collection(db, COLLECTION_NAME);
      if(editingId) await updateDoc(doc(db,COLLECTION_NAME,editingId),{...d,updatedAt:serverTimestamp()});
      else await addDoc(col,{...d,ownerId:user.uid,createdAt:serverTimestamp()});
      if(editingId) setEditingId(null);
      else setFormData(p=>({...initialFormState,creatorName:p.creatorName,threadsAccount:p.threadsAccount}));
      if(redir) setActiveTab('list'); else { setShowSuccessMessage(true); window.scrollTo({top:0,behavior:'smooth'}); setTimeout(()=>setShowSuccessMessage(false),5000); }
    } catch(err){alert('失敗:'+err.message);} finally{setSubmitting(false);}
  };

  const handleDelete = async (p) => { if(!user||p.ownerId!==user.uid)return; if(confirm('確定刪除？')) try{await deleteDoc(doc(db,COLLECTION_NAME,p.id));if(editingId===p.id)handleCancelEdit();}catch(e){alert('刪除失敗');} };
  const handleCopyFull = (p) => { 
      let t=`你的名字：${p.creatorName}\nThreads：${p.threadsAccount}\n類型：${p.type}\n名：${p.charName}\n`;
      if(p.type!=='1boy')t+=`女設：${p.femaleSettings}\n`; if(p.type!=='1girl')t+=`男設：${p.maleSettings}\n`;
      if(p.type==='1couple')t+=`定情物：${p.token}\n衣：女${p.clothingAndColor}/男${p.clothingAndColorB}\n花：女${p.flowerAndColor}/男${p.flowerAndColorB}\n物：女${p.favoriteItem}/男${p.favoriteItemB}\n`;
      else t+=`衣：${p.clothingAndColor}\n花：${p.flowerAndColor}\n物：${p.favoriteItem}\n`;
      t+=`獵奇：${p.horrorTheme}`; copyToClipboard(t); 
  };
  const renderPreferenceInput = (l,i,fa,fb) => (
    <div className="flex flex-col"><label className="flex items-center text-sm font-medium text-slate-600 mb-1">{i}{l}</label><div className={`grid gap-2 ${formData.type==='1couple'?'grid-cols-2':'grid-cols-1'}`}><input type="text" name={fa} value={formData[fa]} onChange={handleInputChange} className={`w-full px-3 py-2 rounded-lg border border-slate-300 outline-none text-sm ${formData.type==='1couple'?'bg-pink-50 border-pink-100':''}`} placeholder={formData.type==='1couple'?"女":"填寫"}/>{formData.type==='1couple'&&<input type="text" name={fb} value={formData[fb]} onChange={handleInputChange} className="w-full px-3 py-2 rounded-lg border border-blue-100 bg-blue-50 outline-none text-sm" placeholder="男"/>}</div></div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-10">
      <TailwindInjector />
      <nav className="bg-white shadow-md sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4"><div className="flex justify-between items-center h-16"><h1 className="text-xl font-bold text-indigo-600 flex items-center">OC 設定集 <span className="ml-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full border border-green-200 hidden sm:flex"><Cloud size={10} className="mr-1"/> Vercel版</span></h1><div className="flex space-x-2"><button onClick={()=>setActiveTab('form')} className={`flex items-center px-3 py-2 rounded-lg transition-colors text-sm ${activeTab==='form'?'bg-indigo-600 text-white':'text-slate-600 hover:bg-slate-100'}`}><PlusCircle size={18} className="mr-2"/>{editingId?'編輯':'新增'}</button><button onClick={()=>setActiveTab('list')} className={`flex items-center px-3 py-2 rounded-lg transition-colors text-sm ${activeTab==='list'?'bg-indigo-600 text-white':'text-slate-600 hover:bg-slate-100'}`}><LayoutList size={18} className="mr-2"/>列表 ({profiles.length})</button></div></div></div>
      </nav>
      <main className="max-w-3xl mx-auto p-4 md:p-6">
        <div className={`mb-4 px-4 py-2 rounded-lg flex items-center justify-between text-xs font-medium transition-colors ${user?'bg-emerald-50 text-emerald-700 border border-emerald-100':'bg-slate-100 text-slate-500'}`}><div className="flex items-center">{authLoading?<Loader2 className="animate-spin mr-2" size={14}/>:user?<div className="w-2 h-2 rounded-full bg-emerald-500 mr-2 animate-pulse"></div>:<div className="w-2 h-2 rounded-full bg-slate-400 mr-2"></div>}{authLoading?'連線中...':user?'已連線到資料庫':(firebaseConfig.apiKey==='請貼上你的API_KEY'?'請在程式碼中填入 API Key':'尚未連線')}</div></div>
        {errorMsg&&<div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center"><AlertCircle className="mr-2" size={20}/><span>{errorMsg}</span></div>}
        {activeTab==='form' && (
          <div className="bg-white rounded-xl shadow-lg p-6 md:p-8 animate-fade-in relative transition-all">
            {showSuccessMessage && <div className="mb-6 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg flex items-center"><CheckCircle className="mr-2 text-green-600" size={20}/><span><strong>發佈成功！</strong></span></div>}
            <div className="flex justify-between items-center mb-6 border-b pb-4"><h2 className="text-2xl font-bold text-slate-700 flex items-center">{editingId?'✏️ 編輯角色資料':'填寫角色資料'}</h2>{editingId&&<button onClick={handleCancelEdit} className="text-sm px-3 py-1 bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 flex items-center transition"><X size={14} className="mr-1"/> 取消</button>}</div>
            <form className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div><label className="block text-sm font-medium text-slate-600 mb-1">你的名字 <span className="text-red-500">*</span></label><input type="text" name="creatorName" required value={formData.creatorName} onChange={handleInputChange} className="w-full px-4 py-2 rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 transition"/></div>
                <div><label className="flex items-center text-sm font-medium text-slate-600 mb-1"><AtSign size={14} className="mr-1"/>Threads 帳號 <span className="text-red-500">*</span></label><input type="text" name="threadsAccount" required value={formData.threadsAccount} onChange={handleInputChange} className="w-full px-4 py-2 rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 transition"/></div>
              </div>
              <div><label className="block text-sm font-medium text-slate-600 mb-2">類型</label><div className="grid grid-cols-3 gap-3">
                  {[{val:'1girl',label:'單女',c:'border-pink-200 bg-pink-50 text-pink-700'},{val:'1boy',label:'單男',c:'border-blue-200 bg-blue-50 text-blue-700'},{val:'1couple',label:'雙人',c:'border-purple-200 bg-purple-50 text-purple-700'}].map(o=>(<label key={o.val} className={`cursor-pointer border-2 rounded-lg p-2 text-center transition-all ${formData.type===o.val?`${o.c} ring-2 ring-indigo-300`:'border-slate-200 hover:bg-slate-50 text-slate-500'}`}><input type="radio" name="type" value={o.val} checked={formData.type===o.val} onChange={handleInputChange} className="hidden"/><span className="font-medium text-sm">{o.label}</span></label>))}
              </div></div>
              <div><label className="block text-sm font-medium text-slate-600 mb-1">人設名字</label><input type="text" name="charName" value={formData.charName} onChange={handleInputChange} className="w-full px-4 py-2 rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 transition"/></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(formData.type==='1girl'||formData.type==='1couple')&&<div className="bg-pink-50/50 p-4 rounded-lg border border-pink-100 md:col-span-1"><label className="flex items-center text-sm font-medium text-pink-700 mb-2"><Heart size={16} className="mr-2"/>女人設 (限英)</label><textarea name="femaleSettings" rows="5" value={formData.femaleSettings} onChange={handleInputChange} className="w-full px-4 py-2 rounded-lg border border-pink-200 outline-none font-mono text-sm"></textarea></div>}
                {(formData.type==='1boy'||formData.type==='1couple')&&<div className="bg-blue-50/50 p-4 rounded-lg border border-blue-100 md:col-span-1"><label className="flex items-center text-sm font-medium text-blue-700 mb-2"><User size={16} className="mr-2"/>男人設 (限英)</label><textarea name="maleSettings" rows="5" value={formData.maleSettings} onChange={handleInputChange} className="w-full px-4 py-2 rounded-lg border border-blue-200 outline-none font-mono text-sm"></textarea></div>}
              </div>
              {formData.type==='1couple'&&<div><label className="flex items-center text-sm font-medium text-slate-600 mb-1"><Heart size={16} className="mr-2 text-purple-500"/>定情物</label><input type="text" name="token" value={formData.token} onChange={handleInputChange} className="w-full px-4 py-2 rounded-lg border border-slate-300 outline-none transition"/></div>}
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 space-y-4"><div className="flex items-center gap-2"><span className="text-xs font-bold text-slate-400 uppercase tracking-wider">喜好 (選填)</span></div><div className="grid grid-cols-1 md:grid-cols-3 gap-6">{renderPreferenceInput('衣著/色',<Shirt size={16} className="mr-2 text-indigo-500"/>,'clothingAndColor','clothingAndColorB')}{renderPreferenceInput('花/色',<Flower size={16} className="mr-2 text-rose-500"/>,'flowerAndColor','flowerAndColorB')}{renderPreferenceInput('物品',<Package size={16} className="mr-2 text-amber-500"/>,'favoriteItem','favoriteItemB')}</div></div>
              <div><label className="flex items-center text-sm font-medium text-slate-600 mb-1"><Skull size={16} className="mr-2 text-red-600"/>獵奇接受度</label><input type="text" name="horrorTheme" value={formData.horrorTheme} onChange={handleInputChange} className="w-full px-4 py-2 rounded-lg border border-slate-300 outline-none transition"/></div>
              <div className="flex gap-3 pt-2">
                {!editingId&&<button type="button" onClick={(e)=>handleFormSubmit(e,false)} disabled={submitting||authLoading||!user} className="flex-1 font-bold py-3 rounded-lg shadow-md bg-emerald-600 hover:bg-emerald-700 text-white flex justify-center items-center disabled:bg-slate-400">{submitting?<Loader2 className="animate-spin mr-2"/>:<PlusCircle className="mr-2"/>} 儲存並新增下一位</button>}
                <button type="button" onClick={(e)=>handleFormSubmit(e,true)} disabled={submitting||authLoading||!user} className={`flex-1 font-bold py-3 rounded-lg shadow-md flex justify-center items-center text-white disabled:bg-slate-400 ${editingId?'bg-teal-600':'bg-indigo-600'}`}>{submitting?<Loader2 className="animate-spin mr-2"/>:<Save className="mr-2"/>} {editingId?'更新並結束':'儲存並查看列表'}</button>
              </div>
            </form>
          </div>
        )}
        {activeTab==='list'&&(
          <div className="space-y-6 animate-fade-in">
             <div className="flex justify-between items-end border-b pb-2 mb-4 gap-2"><h2 className="text-2xl font-bold text-slate-700">雲端人設庫</h2><div className="flex bg-slate-200 rounded-lg p-1 text-sm"><button onClick={()=>setViewMode('latest')} className={`px-3 py-1.5 rounded-md ${viewMode==='latest'?'bg-white shadow-sm text-indigo-600':'text-slate-500'}`}><Clock size={16} className="inline mr-1"/>最新</button><button onClick={()=>setViewMode('author')} className={`px-3 py-1.5 rounded-md ${viewMode==='author'?'bg-white shadow-sm text-indigo-600':'text-slate-500'}`}><Folder size={16} className="inline mr-1"/>分組</button></div></div>
            {loading?<div className="text-center py-12"><Loader2 className="animate-spin mx-auto text-indigo-500" size={40}/></div>:profiles.length===0?<div className="text-center py-12 text-slate-400">目前沒有資料</div>:
              <div className="space-y-6">{viewMode==='latest'?<div className="grid gap-4">{profiles.map(p=>(<ProfileCard key={p.id} profile={p} user={user} onEdit={handleEdit} onDelete={handleDelete} onCopyFull={handleCopyFull}/>))}</div>:<div className="space-y-4">{groupedProfiles.map(g=>(<AuthorGroup key={g.id} authorName={g.authorName} threadsAccount={g.threadsAccount} profiles={g.profiles} user={user} onEdit={handleEdit} onDelete={handleDelete} onCopyFull={handleCopyFull}/>))}</div>}</div>
            }
          </div>
        )}
      </main>
    </div>
  );
}