import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, onSnapshot, addDoc, updateDoc, doc, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { Tablet, Monitor, Settings, Users, Activity, X, AlertTriangle, Gift, Clock, UserPlus, ArrowRight, Maximize, Edit2, Trash2, BarChart3, Upload, FileCheck, Search, PlusCircle, FileText, FileSpreadsheet, Camera, ZoomIn, ZoomOut, Check, Power, PartyPopper, Contact, MapPin, ShieldAlert, CreditCard, CalendarDays, Filter, Printer, Lock } from 'lucide-react';

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyCrCTKgx0vyJNsnOphjIV3_89I32tYykVA",
  authDomain: "gymconsole-81c3d.firebaseapp.com",
  projectId: "gymconsole-81c3d",
  storageBucket: "gymconsole-81c3d.firebasestorage.app",
  messagingSenderId: "946657492403",
  appId: "1:946657492403:web:9c33ac5f39657e386bdfc6"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Pricing config
const WORKOUT_PRICES = {
  single: 35,
  double: 50,
  triple: 65
};

const WORKOUT_TYPES = {
  single: 'אימון יחיד',
  double: 'אימון זוגי',
  triple: 'אימון שלישייה'
};

const HEBREW_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

// --- Helpers ---
const TIME_OPTIONS = [];
for (let h = 0; h < 24; h++) {
  for (let m = 0; m < 60; m += 15) {
    TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
}

const getNearest15Mins = () => {
  const now = new Date();
  let minutes = now.getMinutes();
  let hours = now.getHours();
  const roundedMins = Math.round(minutes / 15) * 15;
  if (roundedMins === 60) {
     hours = (hours + 1) % 24;
     minutes = 0;
  } else {
     minutes = roundedMins;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

const formatIL = (dateVal) => {
  if (!dateVal) return '';
  if (typeof dateVal === 'string' && dateVal.includes('-')) {
     const parts = dateVal.split('-');
     if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return dateVal;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const getLocalYYYYMMDD = (dateStrOrTs) => {
  const d = new Date(dateStrOrTs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getDatetimeLocalStr = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// --- Custom Components ---
function ILDateInput({ name, value, onChange, className }) {
  const [focused, setFocused] = useState(false);
  const displayValue = value ? formatIL(value) : '';
  
  return (
    <input
      type={focused ? "date" : "text"}
      name={name}
      value={focused ? value : displayValue}
      onChange={onChange}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className={`${className} text-center font-mono`}
      placeholder="DD/MM/YYYY"
      dir="ltr"
    />
  );
}

const compressImage = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
        } else {
          if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.6));
      };
    };
    reader.onerror = error => reject(error);
  });
};

function ImageCropper({ src, onComplete, onCancel }) {
  const [img, setImg] = useState(null);
  const [scale, setScale] = useState(1);
  const [minScale, setMinScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  
  const CROP_SIZE = 250;

  useEffect(() => {
    const image = new Image();
    image.src = src;
    image.onload = () => {
      setImg(image);
      const initialMinScale = Math.max(CROP_SIZE / image.width, CROP_SIZE / image.height);
      setMinScale(initialMinScale);
      setScale(initialMinScale);
      setPos({
         x: (CROP_SIZE - image.width * initialMinScale) / 2,
         y: (CROP_SIZE - image.height * initialMinScale) / 2
      });
    };
  }, [src]);

  const handlePointerDown = (e) => {
    setDragging(true);
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    setDragStart({ x: clientX - pos.x, y: clientY - pos.y });
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    setPos({ x: clientX - dragStart.x, y: clientY - dragStart.y });
  };

  const handlePointerUp = () => setDragging(false);

  const handleSave = () => {
    const canvas = document.createElement('canvas');
    canvas.width = CROP_SIZE;
    canvas.height = CROP_SIZE;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CROP_SIZE, CROP_SIZE);
    ctx.drawImage(img, pos.x, pos.y, img.width * scale, img.height * scale);
    onComplete(canvas.toDataURL('image/jpeg', 0.8));
  };

  if (!img) return null;

  return (
    <div className="fixed inset-0 bg-black/90 z-[100] flex flex-col items-center justify-center p-4 touch-none"
         onMouseMove={handlePointerMove} onMouseUp={handlePointerUp} onMouseLeave={handlePointerUp}
         onTouchMove={handlePointerMove} onTouchEnd={handlePointerUp}>
      <div className="text-white text-center mb-6">
        <h3 className="text-2xl font-black mb-2">התאם את תמונת הפרופיל</h3>
        <p className="text-zinc-400">גרור את התמונה למרכז הריבוע והשתמש בזום</p>
      </div>
      <div className="relative overflow-hidden bg-zinc-900 border-2 border-dashed border-amber-500 rounded-3xl cursor-move shadow-[0_0_50px_rgba(245,158,11,0.2)]"
           style={{ width: CROP_SIZE, height: CROP_SIZE }}
           onMouseDown={handlePointerDown} onTouchStart={handlePointerDown}>
        <img src={src} alt="crop" draggable="false"
          style={{ position: 'absolute', left: pos.x, top: pos.y, width: img.width * scale, height: img.height * scale, maxWidth: 'none', pointerEvents: 'none' }} />
        <div className="absolute inset-0 border-4 border-amber-500/50 rounded-3xl pointer-events-none"></div>
      </div>
      <div className="w-full max-w-xs mt-8 bg-zinc-900/50 p-4 rounded-2xl backdrop-blur-md border border-white/10">
        <div className="flex items-center gap-4 text-zinc-400">
          <ZoomOut size={24} />
          <input type="range" min={minScale} max={minScale * 3} step="0.01" value={scale} onChange={(e) => setScale(parseFloat(e.target.value))} className="flex-1 accent-amber-500" />
          <ZoomIn size={24} />
        </div>
      </div>
      <div className="flex gap-4 mt-8 w-full max-w-xs">
        <button type="button" onClick={onCancel} className="flex-1 py-4 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-bold transition-colors">ביטול</button>
        <button type="button" onClick={handleSave} className="flex-1 py-4 bg-amber-500 hover:bg-amber-400 text-zinc-900 rounded-xl font-black flex items-center justify-center gap-2 transition-colors"><Check size={20}/> אישור חיתוך</button>
      </div>
    </div>
  );
}

function SearchableSelect({ items, selectedId, onChange, placeholder, allowAll = true }) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) { if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setIsOpen(false); }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (selectedId === 'all') setSearchTerm('');
      else { const t = items.find(t => t.id === selectedId); setSearchTerm(t ? t.fullName : ''); }
    }
  }, [isOpen, selectedId, items]);

  const activeItems = items.filter(t => t.isActive !== false);
  const filteredItems = activeItems.filter(t => t.fullName.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <div className="relative">
        <input type="text" value={isOpen ? searchTerm : (selectedId === 'all' ? 'סיכום כללי (הכל)' : (items.find(t => t.id === selectedId)?.fullName || ''))}
          onChange={(e) => { setSearchTerm(e.target.value); if (!isOpen) setIsOpen(true); }}
          onFocus={() => { setIsOpen(true); setSearchTerm(''); }}
          placeholder={placeholder || "הקלד לחיפוש..."}
          className="w-full p-3.5 pl-10 border-2 border-zinc-200 rounded-xl focus:border-amber-500 outline-none font-bold text-zinc-800 bg-zinc-50 hover:bg-white transition-colors cursor-text" />
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
      </div>
      {isOpen && (
        <div className="absolute z-50 w-full mt-2 bg-white border border-zinc-200 rounded-xl shadow-2xl max-h-60 overflow-y-auto top-full left-0">
          {allowAll && (
            <div className={`p-3 hover:bg-amber-50 cursor-pointer font-bold border-b border-zinc-100 transition-colors ${selectedId === 'all' ? 'bg-amber-50 text-amber-600' : 'text-zinc-800'}`}
              onClick={() => { onChange('all'); setIsOpen(false); }}>סיכום כללי (הכל)</div>
          )}
          {filteredItems.length === 0 ? (
            <div className="p-4 text-zinc-500 text-sm font-medium text-center">לא נמצאו תוצאות פעילות.</div>
          ) : (
            filteredItems.map(t => (
              <div key={t.id} className={`p-3 hover:bg-amber-50 cursor-pointer font-medium transition-colors ${selectedId === t.id ? 'bg-amber-50 text-amber-600 font-bold' : 'text-zinc-700'}`}
                onClick={() => { onChange(t.id); setIsOpen(false); }}>{t.fullName}</div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// --- Main App Component ---
export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('home'); 
  const [isFullScreen, setIsFullScreen] = useState(false);
  
  const [workouts, setWorkouts] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [members, setMembers] = useState([]);
  const [sysPassword, setSysPassword] = useState('416'); // Default admin password

  useEffect(() => {
    const initAuth = async () => { try { await signInAnonymously(auth); } catch (err) { console.error("Auth error:", err); } };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubWorkouts = onSnapshot(collection(db, 'workouts'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      data.sort((a, b) => b.startTime - a.startTime);
      setWorkouts(data);
    });
    const unsubTrainers = onSnapshot(collection(db, 'trainers'), (snapshot) => setTrainers(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubMembers = onSnapshot(collection(db, 'members'), (snapshot) => setMembers(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));
    
    // Fetch Admin Password
    const unsubAdmin = onSnapshot(doc(db, 'settings', 'admin'), (docSnap) => {
      if (docSnap.exists() && docSnap.data().password) setSysPassword(docSnap.data().password);
      else setDoc(doc(db, 'settings', 'admin'), { password: '416' }, {merge: true});
    });

    return () => { unsubWorkouts(); unsubTrainers(); unsubMembers(); unsubAdmin(); };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const checkActiveWorkouts = () => {
      const now = Date.now();
      workouts.forEach(workout => {
        if (workout.status === 'active') {
          const endTime = workout.startTime + (workout.duration * 60000);
          if (now >= endTime) {
            updateDoc(doc(db, 'workouts', workout.id), { status: 'completed' }).catch(console.error);
          }
        }
      });
    };
    const intervalId = setInterval(checkActiveWorkouts, 10000);
    return () => clearInterval(intervalId);
  }, [workouts, user]);

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-950 text-amber-500" dir="rtl">
        <div className="text-center">
          <Activity className="mx-auto mb-4 animate-spin" size={48} />
          <div className="text-2xl font-bold animate-pulse">מתחבר למסד הנתונים...</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen font-sans text-zinc-900 selection:bg-amber-500/30 ${isFullScreen ? 'bg-zinc-950' : 'bg-slate-50'}`} dir="rtl">
      {!isFullScreen && (
        <header className="bg-gradient-to-r from-zinc-950 to-zinc-900 text-white p-4 shadow-lg border-b border-zinc-800 flex justify-between items-center sticky top-0 z-20">
          <div className="flex items-center gap-4 cursor-pointer hover:opacity-90 transition-opacity" onClick={() => setView('home')}>
            <div className="bg-white/10 p-1.5 rounded-xl border border-white/5 shadow-inner">
              <img src="https://i.postimg.cc/W3H8rcpn/lwgw-e1575800815994.jpg" alt="לוגו המכון" className="h-10 md:h-14 object-contain rounded-lg" />
            </div>
            <h1 className="text-xl md:text-3xl font-black tracking-tight hidden sm:block text-zinc-50 drop-shadow-sm">
              מערכת ניהול <span className="text-transparent bg-clip-text bg-gradient-to-l from-amber-400 to-amber-600">מתחם כושר</span>
            </h1>
          </div>
          {view !== 'home' && (
            <button onClick={() => setView('home')} className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl transition-all border border-white/10 shadow-sm active:scale-95">
              <ArrowRight size={18} />
              <span className="hidden md:inline">חזרה לתפריט</span>
            </button>
          )}
        </header>
      )}

      <main className={`${isFullScreen ? 'p-0 h-screen' : 'p-4 md:p-8 h-full max-w-7xl mx-auto'}`}>
        {view === 'home' && <HomeView setView={setView} />}
        {view === 'tablet' && <TabletView trainers={trainers} members={members} workouts={workouts} />}
        {view === 'board' && <BoardView workouts={workouts} isFullScreen={isFullScreen} setIsFullScreen={setIsFullScreen} />}
        {view === 'admin' && <AdminView workouts={workouts} trainers={trainers} members={members} sysPassword={sysPassword} />}
      </main>
    </div>
  );
}

// --- Home View ---
function HomeView({ setView }) {
  return (
    <div className="max-w-5xl mx-auto mt-6 md:mt-12">
      <div className="text-center mb-12">
        <h2 className="text-4xl md:text-5xl font-black text-zinc-900 mb-4 tracking-tight drop-shadow-sm">ברוכים הבאים למערכת הניהול</h2>
        <p className="text-lg md:text-xl text-zinc-500 font-medium">בחר את הממשק המבוקש כדי להתחיל בעבודה</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        <div onClick={() => setView('tablet')} className="bg-white p-8 rounded-[2rem] shadow-xl shadow-zinc-200/50 hover:shadow-2xl hover:-translate-y-2 transition-all cursor-pointer flex flex-col items-center text-center border border-zinc-100 group relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-amber-400 to-amber-500"></div>
          <div className="bg-amber-50 p-6 rounded-full text-amber-500 mb-6 group-hover:scale-110 group-hover:rotate-3 transition-transform shadow-inner"><Tablet size={48} /></div>
          <h2 className="text-2xl font-black mb-3 text-zinc-800">עמדת רישום</h2>
          <p className="text-zinc-500 font-medium leading-relaxed">ממשק ייעודי להזנת נוכחות מהירה למאמנים ומנויים בכניסה.</p>
        </div>
        
        <div onClick={() => setView('board')} className="bg-gradient-to-br from-zinc-900 to-zinc-950 p-8 rounded-[2rem] shadow-xl hover:shadow-2xl hover:shadow-green-900/20 hover:-translate-y-2 transition-all cursor-pointer flex flex-col items-center text-center border border-zinc-800 group relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-green-400 to-green-500"></div>
          <div className="bg-white/5 p-6 rounded-full text-green-400 mb-6 group-hover:scale-110 group-hover:rotate-3 transition-transform shadow-inner"><Monitor size={48} /></div>
          <h2 className="text-2xl font-black mb-3 text-white">לוח תצוגה חי</h2>
          <p className="text-zinc-400 font-medium leading-relaxed">מסך מרכזי למתחם המציג את כל האימונים הפעילים בזמן אמת.</p>
        </div>

        <div onClick={() => setView('admin')} className="bg-white p-8 rounded-[2rem] shadow-xl shadow-zinc-200/50 hover:shadow-2xl hover:-translate-y-2 transition-all cursor-pointer flex flex-col items-center text-center border border-zinc-100 group relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-blue-500 to-blue-600"></div>
          <div className="bg-blue-50 p-6 rounded-full text-blue-600 mb-6 group-hover:scale-110 group-hover:rotate-3 transition-transform shadow-inner"><Settings size={48} /></div>
          <h2 className="text-2xl font-black mb-3 text-zinc-800">מערכת ניהול</h2>
          <p className="text-zinc-500 font-medium leading-relaxed">בקרה חכמה, דוחות פיננסיים, צוות מאמנים ומערכת מנויים.</p>
        </div>
      </div>
    </div>
  );
}

// --- Tablet View ---
function TabletView({ trainers, members, workouts }) {
  const [step, setStep] = useState('login');
  const [idInput, setIdInput] = useState('');
  
  const [activeTrainer, setActiveTrainer] = useState(null);
  const [activeMember, setActiveMember] = useState(null);
  const [welcomeName, setWelcomeName] = useState('');

  const [traineeName, setTraineeName] = useState('');
  const [workoutType, setWorkoutType] = useState('single');
  const [duration, setDuration] = useState(60);
  const [startTimeInput, setStartTimeInput] = useState('');
  
  const [formError, setFormError] = useState('');

  const todayStr = new Intl.DateTimeFormat('he-IL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!idInput) return;

    const trainer = trainers.find(t => t.id === idInput);
    if (trainer) {
      if (trainer.hasPaid === false) { setActiveTrainer(trainer); setStep('trainer_unpaid_warning'); return; }
      if (trainer.isActive === false) {
        try {
          await updateDoc(doc(db, 'trainers', trainer.id), { isActive: true });
          trainer.isActive = true;
          setWelcomeName(trainer.fullName);
          setStep('welcome_back');
          setTimeout(() => { setActiveTrainer(trainer); setStartTimeInput(getNearest15Mins()); setStep('form_trainer'); }, 3500);
          return;
        } catch (err) { console.error(err); }
      }
      setActiveTrainer(trainer);
      setStartTimeInput(getNearest15Mins());
      setStep('form_trainer');
      return;
    }

    const member = members.find(m => m.id === idInput);
    if (member) {
      const todayZero = new Date().setHours(0,0,0,0);
      const expiryZero = member.expiryDate ? new Date(member.expiryDate).setHours(0,0,0,0) : 0;
      const daysLeft = member.expiryDate ? Math.ceil((expiryZero - todayZero) / (1000 * 60 * 60 * 24)) : -1;
      
      if (member.isActive === false || daysLeft < 0) {
        setActiveMember(member);
        setStep('member_expired');
        return;
      }
      
      // מניעת כפילות - בדיקה אם יש למנוי אימון פעיל כרגע על הלוח
      const activeMemberWorkout = workouts.find(w => w.memberId === member.id && w.status === 'active');
      if (activeMemberWorkout) {
         setActiveMember(member);
         setStep('member_already_active');
         return;
      }

      try {
        await addDoc(collection(db, 'workouts'), {
          isMember: true,
          trainerId: 'member',
          memberId: member.id,
          trainerName: 'מנוי עצמאי',
          traineeName: member.fullName,
          type: 'member_workout',
          price: 0,
          duration: 60, // אימון מנוי הוא ל-60 דקות ויעלם אוטומטית אחריהן
          startTime: Date.now(),
          createdAt: Date.now(),
          status: 'active'
        });
        
        if (daysLeft <= 7) {
          setWelcomeName(member.fullName);
          setActiveMember({...member, daysLeft});
          setStep('member_expiring_soon');
        } else {
          setWelcomeName(member.fullName);
          setStep('member_success');
        }
      } catch (error) { console.error("Error adding member workout: ", error); }
      return;
    }
    setStep('unrecognized');
  };

  const handleContinueToWorkout = () => {
    if (activeTrainer.isActive === false) {
      updateDoc(doc(db, 'trainers', activeTrainer.id), { isActive: true }).catch(console.error);
      activeTrainer.isActive = true;
    }
    setStartTimeInput(getNearest15Mins());
    setStep('form_trainer');
  };

  const handleSubmitTrainerWorkout = async (e) => {
    e.preventDefault();
    setFormError(''); // איפוס השגיאה בעת ניסיון שליחה
    if (!traineeName || !startTimeInput) return;
    
    const now = new Date();
    const [hours, minutes] = startTimeInput.split(':').map(Number);
    const startTimestamp = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes).getTime();
    
    // בדיקה האם למאמן כבר יש אימון פעיל באותה שעה בדיוק
    const existingWorkout = workouts.find(w => w.trainerId === activeTrainer.id && w.status === 'active' && w.startTime === startTimestamp);
    if (existingWorkout) {
        setFormError('כבר יש לך אימון פעיל שרשום בדיוק לשעה הזו!');
        return;
    }

    try {
      await addDoc(collection(db, 'workouts'), {
        isMember: false,
        trainerId: activeTrainer.id,
        trainerName: activeTrainer.fullName,
        traineeName,
        type: workoutType,
        price: WORKOUT_PRICES[workoutType],
        duration: parseInt(duration),
        startTime: startTimestamp,
        createdAt: Date.now(),
        status: 'active'
      });
      setStep('success_trainer');
    } catch (error) { console.error("Error adding workout: ", error); }
  };

  const resetAll = () => {
    setIdInput(''); setActiveTrainer(null); setActiveMember(null); setTraineeName(''); setWorkoutType('single'); setDuration(60); setStartTimeInput(''); setFormError(''); setStep('login');
  };

  return (
    <div className="max-w-md mx-auto bg-white rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] overflow-hidden mt-4 border border-zinc-100 relative">
      <div className="bg-gradient-to-br from-zinc-950 to-zinc-900 text-white p-8 text-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-amber-500 rounded-full blur-[50px] opacity-20 -mr-10 -mt-10 pointer-events-none"></div>
        <h2 className="text-3xl font-black relative z-10 drop-shadow-md">עמדת כניסה</h2>
        <p className="mt-2 text-amber-400 font-medium text-lg relative z-10">{todayStr}</p>
      </div>

      <div className="p-8">
        {step === 'login' && (
          <form onSubmit={handleLogin} className="space-y-8">
            <div className="text-center mb-6">
              <div className="bg-zinc-50 w-24 h-24 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-inner border border-zinc-100"><Users className="text-zinc-400" size={40} /></div>
              <h3 className="text-xl font-bold text-zinc-800">הזדהות למערכת</h3>
              <p className="text-zinc-500 mt-1 text-sm">מאמנים ומנויים - הקלידו ת.ז כדי להיכנס</p>
            </div>
            <div>
              <input type="text" placeholder="מספר ת.ז." value={idInput} onChange={e => setIdInput(e.target.value)} className="w-full text-center text-3xl font-bold p-5 border-2 border-zinc-200 rounded-2xl focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20 outline-none transition-all bg-zinc-50 hover:bg-white placeholder:text-zinc-300 shadow-sm" />
            </div>
            <button type="submit" className="w-full bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-zinc-950 text-xl font-black py-4 rounded-2xl transition-all shadow-lg shadow-amber-500/30 active:scale-95 flex justify-center items-center gap-2">כניסה <ArrowRight size={20}/></button>
          </form>
        )}

        {step === 'welcome_back' && (
          <div className="text-center space-y-6 py-8 animate-in fade-in zoom-in duration-500">
            <div className="w-24 h-24 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner border-4 border-white ring-1 ring-amber-100"><PartyPopper size={48} /></div>
            <h3 className="text-3xl font-black text-zinc-800">איזה כיף שחזרת!</h3>
            <p className="text-lg text-zinc-500 font-medium">ברוך שובך למשפחה, <strong className="text-amber-600">{welcomeName}</strong>.<br/>הפרופיל שלך הופעל מחדש אוטומטית.</p>
            <div className="flex justify-center mt-4"><Activity className="animate-spin text-zinc-300" size={24} /></div>
          </div>
        )}

        {step === 'trainer_unpaid_warning' && (
          <div className="text-center space-y-6 py-4 animate-in fade-in zoom-in duration-300">
            <div className="w-24 h-24 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner border-4 border-white ring-1 ring-red-100"><CreditCard size={48} /></div>
            <h3 className="text-3xl font-black text-zinc-800">נדרש הסדר תשלום!</h3>
            <p className="text-zinc-500 font-medium text-lg leading-relaxed">שלום <strong className="text-red-600">{activeTrainer.fullName}</strong>,<br/>במערכת מופיע כי טרם הוסדר התשלום עבור החודש הקודם.<br/><br/><span className="text-zinc-800 font-bold">אנא גש לפקיד/ת הקבלה להסדרת התשלום בהקדם האפשרי.</span></p>
            <div className="pt-6 space-y-3">
              <button onClick={handleContinueToWorkout} className="w-full bg-amber-500 hover:bg-amber-600 text-zinc-950 text-lg font-bold py-3.5 rounded-xl transition-all shadow-md active:scale-95">הבנתי, המשך לאימון</button>
              <button onClick={resetAll} className="w-full bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-lg font-bold py-3.5 rounded-xl transition-all shadow-sm active:scale-95">ביטול כניסה</button>
            </div>
          </div>
        )}

        {step === 'member_expired' && (
          <div className="text-center space-y-6 py-4 animate-in fade-in zoom-in duration-300">
            <div className="w-24 h-24 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner border-4 border-white ring-1 ring-red-100"><ShieldAlert size={48} /></div>
            <h3 className="text-3xl font-black text-zinc-800">המנוי הסתיים!</h3>
            <p className="text-zinc-500 font-medium text-lg">שלום <strong className="text-red-600">{activeMember.fullName}</strong>,<br/>תוקף המנוי שלך פג. אנא גש לקבלה כדי לחדש אותו.</p>
            <div className="pt-6"><button onClick={resetAll} className="w-full bg-zinc-900 hover:bg-zinc-800 text-white text-lg font-bold py-3.5 rounded-xl transition-all shadow-md active:scale-95">חזור למסך הראשי</button></div>
          </div>
        )}

        {/* הודעת שגיאה - מנוי שכבר רשום על הלוח */}
        {step === 'member_already_active' && (
          <div className="text-center space-y-6 py-4 animate-in fade-in zoom-in duration-300">
            <div className="w-24 h-24 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner border-4 border-white ring-1 ring-red-100"><AlertTriangle size={48} /></div>
            <h3 className="text-3xl font-black text-zinc-800">כבר נרשמת!</h3>
            <p className="text-zinc-500 font-medium text-lg">שלום <strong className="text-red-600">{activeMember.fullName}</strong>,<br/>כבר נרשמת בהצלחה והאימון שלך מופיע על הלוח החי. לא ניתן להירשם פעמיים במקביל.</p>
            <div className="pt-6"><button onClick={resetAll} className="w-full bg-zinc-900 hover:bg-zinc-800 text-white text-lg font-bold py-3.5 rounded-xl transition-all shadow-md active:scale-95">חזור למסך הראשי</button></div>
          </div>
        )}

        {step === 'unrecognized' && (
          <div className="text-center space-y-6 py-4 animate-in fade-in zoom-in duration-300">
            <div className="w-24 h-24 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner border-4 border-white ring-1 ring-red-100"><AlertTriangle size={48} /></div>
            <h3 className="text-3xl font-black text-zinc-800">משתמש לא מזוהה!</h3>
            <p className="text-zinc-500 font-medium text-lg">תעודת הזהות <strong className="text-red-600">{idInput}</strong> אינה רשומה במערכת.<br/>אנא גש לפקיד/ת הקבלה להמשך טיפול ורישום.</p>
            <div className="pt-6"><button onClick={resetAll} className="w-full bg-zinc-900 hover:bg-zinc-800 text-white text-lg font-bold py-3.5 rounded-xl transition-all shadow-md active:scale-95">חזור למסך הראשי</button></div>
          </div>
        )}

        {step === 'member_success' && (
          <div className="text-center space-y-6 py-4 animate-in fade-in zoom-in duration-300">
            <div className="w-24 h-24 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner border-4 border-white ring-1 ring-indigo-100"><Activity size={48} /></div>
            <h3 className="text-3xl font-black text-zinc-800">אימון פורה!</h3>
            <p className="text-zinc-500 font-medium text-lg"><strong className="text-indigo-600">{welcomeName}</strong>, נרשמת בהצלחה לאימון.</p>
            <div className="pt-6"><button onClick={resetAll} className="w-full bg-indigo-500 hover:bg-indigo-600 text-white text-lg font-bold py-3.5 rounded-xl transition-all shadow-md active:scale-95">סיום</button></div>
          </div>
        )}

        {step === 'member_expiring_soon' && (
          <div className="text-center space-y-6 py-4 animate-in fade-in zoom-in duration-300">
            <div className="w-24 h-24 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner border-4 border-white ring-1 ring-orange-100"><CalendarDays size={48} /></div>
            <h3 className="text-3xl font-black text-zinc-800">אימון פורה!</h3>
            <p className="text-zinc-500 font-medium text-lg"><strong className="text-orange-600">{welcomeName}</strong>, נרשמת בהצלחה לאימון.</p>
            <div className="bg-orange-100/70 p-5 rounded-xl border border-orange-200 shadow-inner">
              <p className="text-orange-900 font-black text-lg">שים לב! המנוי שלך יסתיים בעוד {activeMember?.daysLeft} ימים.</p>
              <p className="text-orange-800 font-medium mt-1">אנא זכור לגשת לקבלה בימים הקרובים לחידוש המנוי.</p>
            </div>
            <div className="pt-6"><button onClick={resetAll} className="w-full bg-orange-500 hover:bg-orange-600 text-white text-lg font-bold py-3.5 rounded-xl transition-all shadow-md active:scale-95">המשך לאימון</button></div>
          </div>
        )}

        {step === 'form_trainer' && (
          <form onSubmit={handleSubmitTrainerWorkout} className="space-y-6">
            <div className="flex items-center justify-between bg-amber-50/50 p-4 rounded-2xl border border-amber-100 shadow-sm">
              <span className="text-amber-900 font-medium">מאמן מחובר:</span>
              <span className="bg-white text-amber-600 font-bold px-4 py-1.5 rounded-xl shadow-sm border border-amber-100 flex items-center gap-2">
                {activeTrainer?.profilePicBase64 ? <img src={activeTrainer.profilePicBase64} className="w-6 h-6 rounded-full object-cover border border-amber-200" /> : <Users size={16}/>}
                {activeTrainer.fullName}
              </span>
            </div>

            <div>
              <label className="block text-zinc-700 font-bold text-sm mb-2">שם המתאמן</label>
              <input type="text" required placeholder="למשל: יואב לוי" value={traineeName} onChange={e => setTraineeName(e.target.value)} className="w-full p-4 text-lg border-2 border-zinc-200 rounded-xl focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20 outline-none transition-all bg-zinc-50 font-bold shadow-sm" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-zinc-700 font-bold text-sm mb-2">שעת התחלה</label>
                <select required value={startTimeInput} onChange={e => { setStartTimeInput(e.target.value); setFormError(''); }} className="w-full p-4 text-lg border-2 border-zinc-200 rounded-xl focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20 outline-none transition-all bg-zinc-50 font-bold cursor-pointer text-center shadow-sm" dir="ltr">
                  {TIME_OPTIONS.map(time => <option key={time} value={time}>{time}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-zinc-700 font-bold text-sm mb-2">משך אימון</label>
                <select value={duration} onChange={e => setDuration(e.target.value)} className="w-full p-4 text-lg font-bold border-2 border-zinc-200 rounded-xl focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20 outline-none transition-all bg-zinc-50 cursor-pointer shadow-sm">
                  <option value="45">45 דק'</option>
                  <option value="60">שעה</option>
                  <option value="90">שעה וחצי</option>
                  <option value="120">שעתיים</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-zinc-700 font-bold text-sm mb-2">סוג אימון</label>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(WORKOUT_TYPES).map(([key, label]) => (
                  <div key={key} onClick={() => setWorkoutType(key)} className={`cursor-pointer border-2 rounded-xl p-3 text-center text-sm font-bold transition-all shadow-sm flex items-center justify-center min-h-[60px] leading-tight ${workoutType === key ? 'bg-zinc-900 text-amber-400 border-zinc-900 ring-2 ring-offset-1 ring-zinc-900' : 'bg-white text-zinc-500 border-zinc-200 hover:border-zinc-300'}`}>
                    {label.replace('אימון ', '')}
                  </div>
                ))}
              </div>
            </div>
            
            {/* הצגת הודעת שגיאה אם יש התנגשות בזמנים */}
            {formError && (
              <div className="bg-red-50 text-red-600 p-3.5 rounded-xl border border-red-200 text-sm font-bold text-center animate-in fade-in duration-300">
                <AlertTriangle size={16} className="inline-block ml-1 relative -top-0.5" />
                {formError}
              </div>
            )}

            <button type="submit" className="w-full bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-500 hover:to-emerald-600 text-white text-xl font-black py-4 rounded-2xl transition-all shadow-lg shadow-emerald-500/30 active:scale-95 mt-2">התחל אימון עכשיו</button>
            <button type="button" onClick={resetAll} className="w-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 font-bold py-3 rounded-2xl transition-all shadow-sm mt-1">ביטול ויציאה</button>
          </form>
        )}

        {step === 'success_trainer' && (
          <div className="text-center space-y-6 py-4 animate-in fade-in zoom-in duration-300">
            <div className="w-24 h-24 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner border-4 border-white ring-1 ring-emerald-100"><Activity size={48} /></div>
            <h3 className="text-3xl font-black text-zinc-800">האימון נרשם!</h3>
            <p className="text-zinc-500 font-medium">האימון הועבר ללוח התצוגה המרכזי.</p>
            <div className="pt-6 space-y-3">
              <button onClick={() => { setTraineeName(''); setWorkoutType('single'); setDuration(60); setStartTimeInput(getNearest15Mins()); setFormError(''); setStep('form_trainer'); }} className="w-full bg-zinc-50 hover:bg-zinc-100 text-zinc-800 border-2 border-zinc-200 text-lg font-bold py-3.5 rounded-xl transition-all active:scale-95 shadow-sm">+ הוסף אימון נוסף</button>
              <button onClick={resetAll} className="w-full bg-zinc-900 hover:bg-zinc-800 text-white text-lg font-bold py-3.5 rounded-xl transition-all shadow-md active:scale-95">סיום וניתוק</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Live Board View ---
function BoardView({ workouts, isFullScreen, setIsFullScreen }) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => { if (!document.fullscreenElement) setIsFullScreen(false); };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [setIsFullScreen]);

  const activeWorkouts = workouts.filter(w => w.status === 'active' && w.startTime <= currentTime.getTime());

  const toggleFullScreen = () => {
    if (!isFullScreen) {
      if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().then(() => setIsFullScreen(true)).catch(() => setIsFullScreen(true));
      } else setIsFullScreen(true);
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullScreen(false)).catch(() => setIsFullScreen(false));
      } else setIsFullScreen(false);
    }
  };

  return (
    <div className={`w-full flex flex-col bg-gradient-to-br from-zinc-950 via-zinc-900 to-black overflow-hidden relative transition-all duration-300 ${isFullScreen ? 'fixed inset-0 z-[100] h-screen rounded-none border-0' : 'h-[85vh] rounded-[2.5rem] border border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.5)]'}`}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-[400px] bg-amber-500/5 blur-[120px] pointer-events-none rounded-full"></div>

      <div className="bg-black/20 p-6 flex justify-between items-center z-10 relative backdrop-blur-sm border-b border-white/5">
        <div className="flex items-center gap-4">
          <div className="bg-amber-500/10 p-3 rounded-2xl border border-amber-500/20 shadow-inner hidden md:flex"><Activity className="text-amber-400" size={28} /></div>
          <div>
             <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight drop-shadow-md">לוח אימונים חי</h2>
             <p className="text-amber-500/80 text-sm font-bold mt-0.5 tracking-widest uppercase">Live Activity</p>
          </div>
        </div>
        <button onClick={toggleFullScreen} className="bg-white/5 hover:bg-amber-500 hover:text-zinc-950 text-zinc-300 p-3 md:px-5 md:py-3 rounded-2xl transition-all border border-white/10 shadow-lg flex items-center gap-2 font-bold group backdrop-blur-md active:scale-95">
          {isFullScreen ? <X size={20} className="group-hover:text-zinc-950 transition-colors" /> : <Maximize size={20} className="group-hover:text-zinc-950 transition-colors" />}
          <span className="hidden md:inline text-base tracking-wide">{isFullScreen ? "יציאה ממסך מלא" : "מסך מלא"}</span>
        </button>
      </div>

      {activeWorkouts.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center z-10 pb-16 w-full px-4 sm:px-8">
          <div className="text-[clamp(6rem,20vw,26rem)] leading-none font-black text-white font-mono tracking-tighter drop-shadow-[0_0_60px_rgba(255,255,255,0.15)] transition-all whitespace-nowrap">
            {currentTime.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
          <div className="text-3xl md:text-5xl text-amber-400 font-bold mt-8 tracking-wider drop-shadow-md text-center">
            {currentTime.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
          <div className="mt-16 flex items-center gap-3 text-zinc-400 bg-white/5 px-6 py-3 rounded-full border border-white/10 backdrop-blur-md shadow-inner text-center mx-auto max-w-full">
            <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse flex-shrink-0"></div>
            <p className="text-lg md:text-xl font-medium tracking-wide truncate">המתחם פנוי. ממתין לרישום אימונים עתידיים...</p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-none flex flex-col items-center justify-center py-6 md:py-10 z-10 relative bg-black/40 border-b border-white/10 w-full px-4 sm:px-8 shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
            <div className="text-[clamp(5rem,18vw,22rem)] leading-none font-black text-white font-mono tracking-tighter drop-shadow-[0_0_50px_rgba(255,255,255,0.2)] whitespace-nowrap">
              {currentTime.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <div className="text-xl md:text-4xl text-amber-400 font-bold mt-4 tracking-wider drop-shadow-md text-center">
              {currentTime.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
          </div>

          <div className="flex-1 p-6 lg:p-8 overflow-y-auto z-10 scrollbar-hide">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-start">
              {activeWorkouts.map(workout => {
                const endTime = new Date(workout.startTime + (workout.duration * 60000));
                const timeLeftMinutes = Math.max(0, Math.ceil((endTime - currentTime) / 60000));
                const progressPercent = (timeLeftMinutes / workout.duration) * 100;
                
                const isMember = workout.isMember;
                const gradientBar = isMember ? 'from-indigo-500 to-purple-400 shadow-[0_0_15px_rgba(99,102,241,0.5)]' : 'from-amber-500 to-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.5)]';
                const tagBg = isMember ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-white/10 text-amber-400 border-white/5';
                const hoverShadow = isMember ? 'hover:shadow-indigo-500/10' : 'hover:shadow-amber-500/10';

                return (
                  <div key={workout.id} className={`bg-gradient-to-br from-zinc-800/90 to-zinc-900/90 backdrop-blur-xl border border-zinc-700/50 rounded-2xl p-5 shadow-2xl relative overflow-hidden flex flex-col group hover:-translate-y-1 ${hoverShadow} transition-all min-h-[150px]`}>
                    
                    <div className="absolute top-0 left-0 w-full h-2 bg-zinc-800">
                      <div className={`h-full bg-gradient-to-r transition-all duration-1000 ${gradientBar}`} style={{ width: `${progressPercent}%` }}></div>
                    </div>
                    
                    <div className="flex justify-between items-start mt-2 mb-5">
                      <div className="flex-1">
                        <div className={`inline-block px-3 py-1 rounded-md text-sm font-bold mb-2 border shadow-inner ${tagBg}`}>
                          {isMember ? 'מנוי עצמאי' : `מאמן/ת: ${workout.trainerName}`}
                        </div>
                        <h4 className="text-2xl font-black text-white line-clamp-1" title={workout.traineeName}>{workout.traineeName}</h4>
                      </div>
                    </div>
                    <div className="mt-auto flex justify-between items-center text-sm bg-black/40 p-3.5 rounded-xl border border-white/5">
                      <span className={`${isMember ? 'text-indigo-300' : 'text-amber-400/90'} font-bold`}>{isMember ? 'אימון מנוי' : WORKOUT_TYPES[workout.type]}</span>
                      <span className={`${isMember ? 'text-indigo-200' : 'text-zinc-400'} font-medium flex items-center gap-1.5`}>
                        <Clock size={16} /> עד <strong className="text-white text-lg">{endTime.toLocaleTimeString('he-IL', {hour: '2-digit', minute:'2-digit'})}</strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// --- Admin View ---
function AdminView({ workouts, trainers, members, sysPassword }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pwdInput, setPwdInput] = useState('');
  const [pwdError, setPwdError] = useState(false);
  
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [newPwdInput, setNewPwdInput] = useState('');

  const [activeTab, setActiveTab] = useState('daily');
  const [alerts, setAlerts] = useState([]);
  
  // Trainer & Member filtering - DEFAULT IS ACTIVE
  const [trainerSearchTerm, setTrainerSearchTerm] = useState('');
  const [trainerFilterStatus, setTrainerFilterStatus] = useState('active'); // Changed default to 'active'
  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [memberFilterStatus, setMemberFilterStatus] = useState('active'); // Changed default to 'active'

  const [reportType, setReportType] = useState('trainers');
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [reportDate, setReportDate] = useState(getLocalYYYYMMDD(new Date()));
  const [workoutModal, setWorkoutModal] = useState(null);
  
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const firstDay = new Date(currentYear, currentMonth, 1);
  const lastDay = new Date(currentYear, currentMonth + 1, 0);
  
  const [startDate, setStartDate] = useState(getLocalYYYYMMDD(firstDay));
  const [endDate, setEndDate] = useState(getLocalYYYYMMDD(lastDay));
  const [reportTrainerId, setReportTrainerId] = useState('all');
  const [reportMemberId, setReportMemberId] = useState('all');
  
  const [selectedTrainer, setSelectedTrainer] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [cropSrc, setCropSrc] = useState(null);
  const [deleteEntityConfirm, setDeleteEntityConfirm] = useState(null);

  const [pasteImportModal, setPasteImportModal] = useState(false);
  const [pasteText, setPasteText] = useState('');

  // --- Alerts Logic ---
  useEffect(() => {
    const newAlerts = [];
    const today = new Date();
    const todayZero = new Date().setHours(0,0,0,0);
    
    trainers.forEach(trainer => {
      if (trainer.isActive === false) return;
      if (trainer.birthDate) {
        const bDate = new Date(trainer.birthDate);
        if (bDate.getDate() === today.getDate() && bDate.getMonth() === today.getMonth()) newAlerts.push({ type: 'birthday', text: `היום יום הולדת ל${trainer.fullName}! 🎂`, id: `bday-t-${trainer.id}` });
      }
      if (trainer.firstAidExpiry) {
        const expiryDate = new Date(trainer.firstAidExpiry);
        const daysLeft = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
        if (daysLeft <= 30 && daysLeft >= 0) newAlerts.push({ type: 'warning', text: `תעודת עזרה ראשונה של ${trainer.fullName} פגה בעוד ${daysLeft} ימים.`, id: `fa-${trainer.id}` });
        else if (daysLeft < 0) newAlerts.push({ type: 'danger', text: `תעודת עזרה ראשונה של ${trainer.fullName} פגת תוקף! עדכן בדחיפות.`, id: `fa-${trainer.id}` });
      }
    });

    members.forEach(member => {
      if (member.isActive === false) return;
      if (member.expiryDate) {
        const expiryZero = new Date(member.expiryDate).setHours(0,0,0,0);
        const daysLeft = Math.ceil((expiryZero - todayZero) / (1000 * 60 * 60 * 24));
        if (daysLeft < 0) newAlerts.push({ type: 'danger', text: `המנוי של ${member.fullName} פג תוקף! יש לחדש בהקדם.`, id: `sub-exp-${member.id}` });
        else if (daysLeft <= 14) newAlerts.push({ type: 'warning', text: `המנוי של ${member.fullName} יסתיים בעוד ${daysLeft} ימים.`, id: `sub-warn-${member.id}` });
      }
    });
    setAlerts(newAlerts);
  }, [trainers, members]);

  const dailyWorkouts = workouts.filter(w => getLocalYYYYMMDD(w.startTime) === reportDate);

  const rangeWorkouts = workouts.filter(w => {
    if (w.status !== 'completed' && w.status !== 'active') return false;
    if (w.isMember) return false;
    const startTs = new Date(startDate).setHours(0, 0, 0, 0);
    const endTs = new Date(endDate).setHours(23, 59, 59, 999);
    if (w.startTime < startTs || w.startTime > endTs) return false;
    if (reportTrainerId !== 'all' && w.trainerId !== reportTrainerId) return false;
    return true;
  });

  const reportByTrainer = {};
  rangeWorkouts.forEach(w => {
    if (!reportByTrainer[w.trainerId]) { reportByTrainer[w.trainerId] = { name: w.trainerName, totalRevenue: 0, count: 0, details: { single: 0, double: 0, triple: 0 } }; }
    reportByTrainer[w.trainerId].totalRevenue += w.price;
    reportByTrainer[w.trainerId].count += 1;
    reportByTrainer[w.trainerId].details[w.type] += 1;
  });

  // --- ADDED SUMMARY METRICS LOGIC ---
  const totalSingle = rangeWorkouts.filter(w => w.type === 'single').length;
  const totalDouble = rangeWorkouts.filter(w => w.type === 'double').length;
  const totalTriple = rangeWorkouts.filter(w => w.type === 'triple').length;
  const grandTotalWorkouts = rangeWorkouts.length;
  const grandTotalRevenue = rangeWorkouts.reduce((sum, w) => sum + w.price, 0);

  const memberWorkouts = workouts.filter(w => {
    if (!w.isMember) return false;
    const startTs = new Date(startDate).setHours(0, 0, 0, 0);
    const endTs = new Date(endDate).setHours(23, 59, 59, 999);
    if (w.startTime < startTs || w.startTime > endTs) return false;
    if (reportMemberId !== 'all' && w.memberId !== reportMemberId && w.traineeName !== members.find(m=>m.id === reportMemberId)?.fullName) return false;
    return true;
  });

  const displayedTrainers = trainers.filter(t => {
    const matchesSearch = t.fullName.toLowerCase().includes(trainerSearchTerm.toLowerCase()) || t.id.includes(trainerSearchTerm) || (t.phone && t.phone.includes(trainerSearchTerm));
    const isActive = t.isActive !== false;
    const matchesFilter = trainerFilterStatus === 'all' ? true : (trainerFilterStatus === 'active' ? isActive : !isActive);
    return matchesSearch && matchesFilter;
  }).sort((a, b) => (b.isActive !== false ? 1 : 0) - (a.isActive !== false ? 1 : 0));
  
  const displayedMembers = members.filter(m => {
    const matchesSearch = m.fullName.toLowerCase().includes(memberSearchTerm.toLowerCase()) || m.id.includes(memberSearchTerm) || (m.phone && m.phone.includes(memberSearchTerm));
    const isActive = m.isActive !== false;
    const matchesFilter = memberFilterStatus === 'all' ? true : (memberFilterStatus === 'active' ? isActive : !isActive);
    return matchesSearch && matchesFilter;
  }).sort((a, b) => (b.isActive !== false ? 1 : 0) - (a.isActive !== false ? 1 : 0));

  const handleExportCSV = () => {
    let csvContent = "\uFEFF";
    if (reportType === 'trainers') {
      csvContent += "דוח כספיים ופעילות מתחם כושר\n";
      csvContent += `תאריכים:,${formatIL(startDate)},עד,${formatIL(endDate)}\n\n`;
      if (reportTrainerId === 'all') {
        csvContent += "שם מאמן,יחיד (35 שח),זוגי (50 שח),שלישייה (65 שח),סהכ אימונים,לתשלום\n";
        Object.values(reportByTrainer).forEach(report => { csvContent += `${report.name},${report.details.single},${report.details.double},${report.details.triple},${report.count},₪${report.totalRevenue}\n`; });
      } else {
        csvContent += "תאריך,שעה,שם מתאמן,סוג אימון,תעריף\n";
        rangeWorkouts.forEach(w => {
          const wDate = new Date(w.startTime);
          csvContent += `${formatIL(w.startTime)},${wDate.toLocaleTimeString('he-IL', {hour:'2-digit', minute:'2-digit'})},${w.traineeName},${WORKOUT_TYPES[w.type]},₪${w.price}\n`;
        });
      }
      
      // ADDED CSV SUMMARY
      csvContent += `\nסיכום נתונים לטווח הנבחר:\n`;
      csvContent += `סה"כ אימונים יחידים,${totalSingle}\n`;
      csvContent += `סה"כ אימונים זוגיים,${totalDouble}\n`;
      csvContent += `סה"כ אימוני שלישייה,${totalTriple}\n`;
      csvContent += `סה"כ כלל האימונים,${grandTotalWorkouts}\n`;
      if (reportTrainerId !== 'all') {
        csvContent += `סה"כ הכנסות / לתשלום,₪${grandTotalRevenue}\n`;
      }
    } else {
      csvContent += "דוח כניסות מנויים - מתחם כושר\n";
      csvContent += `תאריכים:,${formatIL(startDate)},עד,${formatIL(endDate)}\n\n`;
      csvContent += "תאריך,יום,שעה,שם המנוי,ת.ז,סטטוס\n";
      memberWorkouts.forEach(w => {
        const wDate = new Date(w.startTime);
        const dayName = HEBREW_DAYS[wDate.getDay()];
        const actualMember = members.find(m => m.id === w.memberId || m.fullName === w.traineeName);
        const statusText = actualMember ? (actualMember.isActive !== false ? 'פעיל' : 'לא פעיל') : 'לא ידוע';
        csvContent += `${formatIL(w.startTime)},${dayName},${wDate.toLocaleTimeString('he-IL', {hour:'2-digit', minute:'2-digit'})},${w.traineeName},${w.memberId || '-'},${statusText}\n`;
      });
    }
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Gym_Report_${reportType}_${startDate}_${endDate}.csv`);
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
  };

  const generateAndPrintReport = () => {
    const newWin = window.open('', '_blank', 'width=1000,height=800');
    if (!newWin) {
       alert('אנא אפשר חלונות קופצים (Popups) בדפדפן כדי להדפיס את הדוח.');
       return;
    }

    let tableHtml = '';
    
    if (reportType === 'trainers') {
      if (reportTrainerId === 'all') {
        tableHtml = `
          <table class="w-full text-right border-collapse mt-8 text-lg">
            <thead>
              <tr class="bg-zinc-100 border-b-2 border-zinc-300 text-zinc-800">
                <th class="p-4 border border-zinc-300 font-bold">שם מאמן</th>
                <th class="p-4 border border-zinc-300 font-bold">אימון יחיד</th>
                <th class="p-4 border border-zinc-300 font-bold">אימון זוגי</th>
                <th class="p-4 border border-zinc-300 font-bold">שלישייה</th>
                <th class="p-4 border border-zinc-300 font-bold text-blue-700">סה"כ אימונים</th>
                <th class="p-4 border border-zinc-300 font-bold text-xl text-black">לתשלום</th>
              </tr>
            </thead>
            <tbody>
              ${Object.values(reportByTrainer).length === 0 ? '<tr><td colspan="6" class="p-8 text-center text-zinc-500 border border-zinc-300">אין נתונים להצגה</td></tr>' : ''}
              ${Object.values(reportByTrainer).map(r => `
                <tr class="border-b border-zinc-200">
                  <td class="p-4 border border-zinc-300 font-bold">${r.name}</td>
                  <td class="p-4 border border-zinc-300">${r.details.single}</td>
                  <td class="p-4 border border-zinc-300">${r.details.double}</td>
                  <td class="p-4 border border-zinc-300">${r.details.triple}</td>
                  <td class="p-4 border border-zinc-300 font-bold text-blue-700">${r.count}</td>
                  <td class="p-4 border border-zinc-300 font-black text-xl">₪${r.totalRevenue}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      } else {
        const trainerName = trainers.find(t => t.id === reportTrainerId)?.fullName || '';
        tableHtml = `
          <div class="text-xl font-bold text-amber-700 mb-4 mt-8">עבור מאמן: ${trainerName}</div>
          <table class="w-full text-right border-collapse text-lg">
            <thead>
              <tr class="bg-zinc-100 border-b-2 border-zinc-300 text-zinc-800">
                <th class="p-4 border border-zinc-300 font-bold">תאריך ושעה</th>
                <th class="p-4 border border-zinc-300 font-bold">שם מתאמן</th>
                <th class="p-4 border border-zinc-300 font-bold">סוג אימון</th>
                <th class="p-4 border border-zinc-300 font-bold text-xl text-black">תעריף</th>
              </tr>
            </thead>
            <tbody>
              ${rangeWorkouts.length === 0 ? '<tr><td colspan="4" class="p-8 text-center text-zinc-500 border border-zinc-300">אין נתונים להצגה</td></tr>' : ''}
              ${rangeWorkouts.map(w => `
                <tr class="border-b border-zinc-200">
                  <td class="p-4 border border-zinc-300">${formatIL(w.startTime)} - ${new Date(w.startTime).toLocaleTimeString('he-IL', {hour:'2-digit', minute:'2-digit'})}</td>
                  <td class="p-4 border border-zinc-300 font-bold">${w.traineeName}</td>
                  <td class="p-4 border border-zinc-300">${WORKOUT_TYPES[w.type]}</td>
                  <td class="p-4 border border-zinc-300 font-bold text-xl">₪${w.price}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      }
      
      // ADDED HTML SUMMARY FOR PRINT
      if (rangeWorkouts.length > 0) {
        tableHtml += `
          <div class="mt-8 p-6 bg-zinc-100 rounded-xl border-2 border-zinc-300" style="page-break-inside: avoid;">
            <h3 class="text-2xl font-black text-zinc-800 mb-4 border-b border-zinc-300 pb-2">סיכום נתונים (תקופה מלאה)</h3>
            <div style="display:flex; gap:16px; text-align:center;">
              <div style="flex:1; padding:16px; background:white; border:1px solid #d4d4d8; border-radius:12px;">
                <div style="color:#71717a; font-weight:bold; font-size:14px;">אימונים יחידים</div>
                <div style="font-size:24px; font-weight:900; color:#27272a;">${totalSingle}</div>
              </div>
              <div style="flex:1; padding:16px; background:white; border:1px solid #d4d4d8; border-radius:12px;">
                <div style="color:#71717a; font-weight:bold; font-size:14px;">אימונים זוגיים</div>
                <div style="font-size:24px; font-weight:900; color:#27272a;">${totalDouble}</div>
              </div>
              <div style="flex:1; padding:16px; background:white; border:1px solid #d4d4d8; border-radius:12px;">
                <div style="color:#71717a; font-weight:bold; font-size:14px;">אימוני שלישייה</div>
                <div style="font-size:24px; font-weight:900; color:#27272a;">${totalTriple}</div>
              </div>
              <div style="flex:1; padding:16px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px;">
                <div style="color:#1d4ed8; font-weight:bold; font-size:14px;">סה"כ אימונים במצטבר</div>
                <div style="font-size:30px; font-weight:900; color:#1d4ed8;">${grandTotalWorkouts}</div>
              </div>
              ${reportTrainerId !== 'all' ? `
              <div style="flex:1; padding:16px; background:#fffbeb; border:1px solid #fde68a; border-radius:12px;">
                <div style="color:#b45309; font-weight:bold; font-size:14px;">סה"כ לתשלום</div>
                <div style="font-size:30px; font-weight:900; color:#d97706;">₪${grandTotalRevenue}</div>
              </div>
              ` : ''}
            </div>
          </div>
        `;
      }
    } else {
      const memberName = reportMemberId !== 'all' ? members.find(m => m.id === reportMemberId)?.fullName : 'כל המנויים';
      tableHtml = `
        <div class="text-xl font-bold text-indigo-700 mb-4 mt-8">עבור: ${memberName}</div>
        <table class="w-full text-right border-collapse text-lg">
          <thead>
            <tr class="bg-indigo-50 border-b-2 border-indigo-200 text-indigo-900">
              <th class="p-4 border border-zinc-300 font-bold">תאריך</th>
              <th class="p-4 border border-zinc-300 font-bold">יום בשבוע</th>
              <th class="p-4 border border-zinc-300 font-bold">שעת כניסה</th>
              <th class="p-4 border border-zinc-300 font-bold">שם המנוי</th>
              <th class="p-4 border border-zinc-300 font-bold">ת.ז</th>
            </tr>
          </thead>
          <tbody>
            ${memberWorkouts.length === 0 ? '<tr><td colspan="5" class="p-8 text-center text-zinc-500 border border-zinc-300">אין נתונים להצגה</td></tr>' : ''}
            ${memberWorkouts.map(w => {
              const wDate = new Date(w.startTime);
              return `
              <tr class="border-b border-zinc-200">
                <td class="p-4 border border-zinc-300">${formatIL(w.startTime)}</td>
                <td class="p-4 border border-zinc-300">${HEBREW_DAYS[wDate.getDay()]}</td>
                <td class="p-4 border border-zinc-300 font-bold">${wDate.toLocaleTimeString('he-IL', {hour:'2-digit', minute:'2-digit'})}</td>
                <td class="p-4 border border-zinc-300 font-bold">${w.traineeName}</td>
                <td class="p-4 border border-zinc-300">${w.memberId || '-'}</td>
              </tr>
            `}).join('')}
          </tbody>
        </table>
        ${memberWorkouts.length > 0 ? `
          <div class="mt-8 p-6 bg-indigo-50 text-indigo-900 rounded-xl text-center text-2xl font-bold border-2 border-indigo-200">
            סה"כ כניסות שנרשמו בטווח זה: ${memberWorkouts.length}
          </div>
        ` : ''}
      `;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html dir="rtl" lang="he">
      <head>
        <meta charset="utf-8">
        <title>דוח מתחם כושר - הדפסה</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; margin: 0; padding: 20px; }
            .no-print { display: none !important; }
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; page-break-after: auto; }
          }
          body { font-family: system-ui, -apple-system, sans-serif; background-color: white; }
        </style>
      </head>
      <body class="p-8 max-w-5xl mx-auto">
        <div class="no-print bg-zinc-100 border-2 border-zinc-200 text-zinc-800 p-6 rounded-2xl mb-8 flex justify-between items-center shadow-lg">
          <div>
            <h2 class="text-2xl font-black mb-1">תצוגה מקדימה לדוח</h2>
            <p class="text-zinc-500 font-medium">בדוק את הנתונים, ולחץ על הדפסה כדי לשמור כ-PDF או להדפיס במדפסת.</p>
          </div>
          <button onclick="window.print()" class="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-xl shadow-md font-black text-lg transition-colors cursor-pointer">
            הדפס / שמור כ-PDF עכשיו
          </button>
        </div>

        <div class="text-center mb-10 border-b-4 border-zinc-900 pb-8">
          <img src="https://i.postimg.cc/W3H8rcpn/lwgw-e1575800815994.jpg" alt="לוגו" class="h-24 mx-auto mb-6 object-contain rounded-xl shadow-sm" />
          <h1 class="text-5xl font-black mb-4 text-zinc-900">${reportType === 'trainers' ? 'דוח כספיים ופעילות' : 'דוח מעקב כניסות מנויים'} - מתחם כושר</h1>
          <p class="text-2xl text-zinc-600 font-medium"><strong>טווח הדוח:</strong> ${formatIL(startDate)} עד ${formatIL(endDate)}</p>
        </div>
        
        ${tableHtml}
        
        <div class="mt-16 text-center text-zinc-400 font-medium text-sm no-print">
          הופק מתוך מערכת ניהול מתחם כושר ©
        </div>
      </body>
      </html>
    `;

    newWin.document.open();
    newWin.document.write(htmlContent);
    newWin.document.close();
  };

  const handleChangePassword = async () => {
    if (newPwdInput.length < 3) { alert("הסיסמה חייבת להכיל לפחות 3 תווים."); return; }
    try {
      await setDoc(doc(db, 'settings', 'admin'), { password: newPwdInput }, { merge: true });
      alert("סיסמת המנהל שונתה בהצלחה!");
      setShowPwdModal(false);
      setNewPwdInput('');
    } catch (err) { console.error(err); alert("שגיאה בשינוי סיסמה."); }
  };

  const executeDeleteWorkout = async () => {
    if (deleteConfirmId) {
      await deleteDoc(doc(db, 'workouts', deleteConfirmId));
      setDeleteConfirmId(null);
    }
  };

  const executeDeleteEntity = async () => {
    if (deleteEntityConfirm) {
      await deleteDoc(doc(db, deleteEntityConfirm.collection, deleteEntityConfirm.id));
      setDeleteEntityConfirm(null);
    }
  };

  const handleSaveWorkout = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const newTrainerId = formData.get('trainerId'); 
    const selectedTrainerObj = trainers.find(t => t.id === newTrainerId);
    
    if (!selectedTrainerObj) {
      alert("אנא בחר מאמן מרשימת המאמנים.");
      return;
    }

    const startDateTimeStr = formData.get('startTime');
    const newStartTimeTs = new Date(startDateTimeStr).getTime();

    const dataObj = {
      isMember: false,
      traineeName: formData.get('traineeName'),
      trainerId: newTrainerId,
      trainerName: selectedTrainerObj.fullName,
      type: formData.get('type'),
      price: WORKOUT_PRICES[formData.get('type')],
      duration: parseInt(formData.get('duration')),
      startTime: newStartTimeTs,
      status: 'completed'
    };
    
    if (workoutModal.mode === 'edit') {
      await updateDoc(doc(db, 'workouts', workoutModal.data.id), dataObj);
    } else {
      dataObj.createdAt = Date.now();
      await addDoc(collection(db, 'workouts'), dataObj);
    }
    setWorkoutModal(null);
  };

  const handleProfilePicSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => setCropSrc(event.target.result);
      reader.readAsDataURL(file);
    }
    e.target.value = null;
  };

  const handleSaveTrainer = async (e) => {
    e.preventDefault();
    setUploadingDoc(true);
    const formData = new FormData(e.target);
    const trainerData = {
      id: formData.get('id'),
      fullName: formData.get('fullName'),
      phone: formData.get('phone'),
      birthDate: formData.get('birthDate'),
      firstAidExpiry: formData.get('firstAidExpiry'),
      isActive: selectedTrainer.isActive !== false,
      hasPaid: selectedTrainer.hasPaid !== false
    };

    const firstAidFile = formData.get('firstAidFile');
    const instructorFile = formData.get('instructorFile');

    try {
      if (selectedTrainer.profilePicBase64) trainerData.profilePicBase64 = selectedTrainer.profilePicBase64;
      if (firstAidFile && firstAidFile.size > 0) trainerData.firstAidDocBase64 = await compressImage(firstAidFile);
      else if (selectedTrainer.firstAidDocBase64) trainerData.firstAidDocBase64 = selectedTrainer.firstAidDocBase64;
      if (instructorFile && instructorFile.size > 0) trainerData.instructorDocBase64 = await compressImage(instructorFile);
      else if (selectedTrainer.instructorDocBase64) trainerData.instructorDocBase64 = selectedTrainer.instructorDocBase64;

      await setDoc(doc(db, 'trainers', trainerData.id), trainerData, { merge: true });
    } catch (error) { console.error(error); } finally { setUploadingDoc(false); setSelectedTrainer(null); }
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    setUploadingDoc(true);
    const formData = new FormData(e.target);
    const memberData = {
      id: formData.get('id'),
      fullName: formData.get('fullName'),
      phone: formData.get('phone'),
      address: formData.get('address'),
      expiryDate: formData.get('expiryDate'),
      isActive: selectedMember.isActive !== false
    };

    try {
      if (selectedMember.profilePicBase64) memberData.profilePicBase64 = selectedMember.profilePicBase64;
      await setDoc(doc(db, 'members', memberData.id), memberData, { merge: true });
    } catch (error) { console.error(error); } finally { setUploadingDoc(false); setSelectedMember(null); }
  };

  const handlePasteImport = async () => {
    if (!pasteText.trim()) return;
    setUploadingDoc(true);
    try {
      const lines = pasteText.split(/\r?\n/);
      let addedCount = 0;
      const batch = writeBatch(db);

      for (let line of lines) {
        const cols = line.includes('\t') ? line.split('\t') : line.split(',');
        const name = cols[0]?.replace(/['"]/g, '').trim();
        const phone = cols[1]?.replace(/['"]/g, '').trim() || '';

        if (name && name.length > 1 && !name.includes('שם')) {
          const generatedId = Math.floor(100000000 + Math.random() * 900000000).toString();
          const docRef = doc(db, 'trainers', generatedId);
          batch.set(docRef, {
            id: generatedId,
            fullName: name,
            phone: phone,
            isActive: false,
            hasPaid: true
          });
          addedCount++;
        }
      }

      if (addedCount > 0) {
        await batch.commit();
        alert(`איזה אלופים! ${addedCount} מאמנים הוכנסו למערכת בהצלחה.`);
        setPasteImportModal(false);
        setPasteText('');
      } else {
        alert('לא זיהינו שמות תקינים בטקסט שהודבק. אנא נסה שוב.');
      }
    } catch (err) {
      console.error("Error adding trainers:", err);
      alert('שגיאה בתהליך הייבוא.');
    }
    setUploadingDoc(false);
  };

  // --- Auth Render ---
  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] px-4 animate-in fade-in duration-500">
        <div className="bg-white p-10 rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-zinc-100 max-w-sm w-full text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-blue-500"></div>
          <div className="w-24 h-24 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner border-4 border-white ring-1 ring-blue-100">
            <Lock size={40} />
          </div>
          <h2 className="text-3xl font-black mb-2 text-zinc-900">כניסת הנהלה</h2>
          <p className="text-zinc-500 font-medium mb-8">אנא הזן סיסמת מנהל כדי להמשיך</p>
          
          <input type="password" value={pwdInput} onChange={e=>{setPwdInput(e.target.value); setPwdError(false);}} 
                 className={`w-full text-center text-3xl font-black p-4 border-2 rounded-2xl mb-4 focus:outline-none transition-all ${pwdError ? 'border-red-400 bg-red-50 text-red-600' : 'border-zinc-200 bg-zinc-50 focus:border-blue-500 focus:bg-white text-zinc-800'}`} 
                 placeholder="••••" dir="ltr" autoFocus 
                 onKeyDown={(e) => { if (e.key === 'Enter') { if (pwdInput === sysPassword) setIsAuthenticated(true); else setPwdError(true); } }} />
                 
          {pwdError && <p className="text-red-500 mb-4 font-bold text-sm">הסיסמה שגויה, נסה שוב.</p>}
          
          <button onClick={()=>{ if(pwdInput===sysPassword) setIsAuthenticated(true); else setPwdError(true); }} 
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-black text-xl transition-all shadow-lg shadow-blue-500/30 active:scale-95">
            היכנס למערכת
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative animate-in fade-in duration-500">
      
      {/* Admin Header with Change Password */}
      <div className="flex justify-end mb-4">
        <button onClick={() => setShowPwdModal(true)} className="bg-white border border-zinc-200 text-zinc-600 hover:text-blue-600 hover:bg-blue-50 px-4 py-2 rounded-xl text-sm font-bold shadow-sm transition-colors flex items-center gap-2">
          <Lock size={16}/> החלפת סיסמת ניהול
        </button>
      </div>

      {alerts.length > 0 && (
        <div className="bg-white rounded-2xl shadow-lg border-l-8 border-amber-500 overflow-hidden mb-6">
          <div className="bg-amber-50 px-6 py-4 border-b border-amber-100 flex items-center gap-3">
            <AlertTriangle className="text-amber-600" size={24} />
            <h3 className="text-xl font-bold text-amber-900">התראות מערכת (פעילים)</h3>
          </div>
          <div className="p-5 space-y-3 bg-white max-h-60 overflow-y-auto">
            {alerts.map(alert => (
              <div key={alert.id} className={`flex items-center gap-4 p-4 rounded-xl border ${alert.type === 'birthday' ? 'bg-blue-50/50 border-blue-100 text-blue-900' : alert.type === 'danger' ? 'bg-red-50/50 border-red-100 text-red-900' : 'bg-orange-50/50 border-orange-100 text-orange-900'}`}>
                {alert.type === 'birthday' ? <Gift size={24} className="text-blue-500"/> : <AlertTriangle size={24} className={alert.type === 'danger' ? 'text-red-500' : 'text-orange-500'}/>}
                <span className="font-semibold text-lg">{alert.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex bg-white rounded-2xl shadow-sm p-1.5 gap-2 border border-zinc-200 overflow-x-auto">
        <button onClick={() => setActiveTab('daily')} className={`flex-1 min-w-[140px] py-4 px-4 font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${activeTab === 'daily' ? 'bg-zinc-900 text-amber-400 shadow-md ring-1 ring-zinc-950' : 'text-zinc-600 hover:bg-zinc-100'}`}>
          <Activity size={20} /> פעילות יומית
        </button>
        <button onClick={() => setActiveTab('reports')} className={`flex-1 min-w-[140px] py-4 px-4 font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${activeTab === 'reports' ? 'bg-zinc-900 text-amber-400 shadow-md ring-1 ring-zinc-950' : 'text-zinc-600 hover:bg-zinc-100'}`}>
          <BarChart3 size={20} /> מערכת דוחות
        </button>
        <button onClick={() => setActiveTab('trainers')} className={`flex-1 min-w-[140px] py-4 px-4 font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${activeTab === 'trainers' ? 'bg-zinc-900 text-amber-400 shadow-md ring-1 ring-zinc-950' : 'text-zinc-600 hover:bg-zinc-100'}`}>
          <Users size={20} /> צוות מאמנים
        </button>
        <button onClick={() => setActiveTab('members')} className={`flex-1 min-w-[140px] py-4 px-4 font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${activeTab === 'members' ? 'bg-indigo-600 text-white shadow-md ring-1 ring-indigo-700' : 'text-zinc-600 hover:bg-zinc-100'}`}>
          <CreditCard size={20} /> מערכת מנויים
        </button>
      </div>

      {/* --- TAB: DAILY --- */}
      {activeTab === 'daily' && (
        <div className="bg-white rounded-[2rem] shadow-lg border border-zinc-100 overflow-hidden">
          <div className="p-6 md:p-8 border-b border-zinc-100 bg-zinc-50/50 flex justify-between items-end flex-wrap gap-4">
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-zinc-900">לוח פעילות יומית</h2>
              <p className="text-zinc-500 font-medium mt-1">עקוב, ערוך ונהל את כל אימוני היום בזמן אמת</p>
            </div>
            <div className="flex gap-4 items-center flex-wrap">
               <div className="flex items-center bg-white p-2 pr-4 rounded-xl shadow-sm border border-zinc-200">
                 <label className="font-bold text-zinc-600 text-sm whitespace-nowrap ml-2">בחר תאריך:</label>
                 <ILDateInput name="reportDate" value={reportDate} onChange={e=>setReportDate(e.target.value)} className="p-2 bg-zinc-50 hover:bg-zinc-100 rounded-lg font-bold text-zinc-800 outline-none cursor-pointer border border-zinc-200 transition-colors w-32" />
               </div>
               <button onClick={() => setWorkoutModal({ mode: 'add', data: { traineeName: '', trainerId: '', type: 'single', duration: 60, startTime: Date.now() } })} className="bg-zinc-900 hover:bg-black text-amber-400 font-bold py-3 px-5 rounded-xl shadow-md transition-transform active:scale-95 flex items-center gap-2 border border-zinc-800">
                 <PlusCircle size={20} /> הוסף אימון ידני
               </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-zinc-100/50 text-zinc-500 text-sm uppercase tracking-wide">
                  <th className="p-5 font-bold">שעה</th>
                  <th className="p-5 font-bold">שם מתאמן</th>
                  <th className="p-5 font-bold">מאמן אחראי / סוג</th>
                  <th className="p-5 font-bold">סוג אימון</th>
                  <th className="p-5 font-bold">מחיר</th>
                  <th className="p-5 font-bold text-center">פעולות</th>
                </tr>
              </thead>
              <tbody>
                {dailyWorkouts.length === 0 ? (
                  <tr><td colSpan="6" className="text-center p-16 text-zinc-400 font-medium text-lg">לא נמצאו אימונים לתאריך שנבחר.</td></tr>
                ) : (
                  dailyWorkouts.map(w => {
                    const isFuture = w.startTime > Date.now();
                    const isMember = w.isMember;
                    const currentTrainer = trainers.find(t => t.id === w.trainerId);
                    return (
                    <tr key={w.id} className={`border-b border-zinc-100 transition-colors ${isFuture ? 'opacity-80' : ''} ${isMember ? 'bg-indigo-50/20 hover:bg-indigo-50/50' : 'hover:bg-zinc-50'}`}>
                      <td className="p-5">
                        <span className="font-mono font-bold bg-zinc-100 text-zinc-700 px-3 py-1 rounded-lg">
                          {new Date(w.startTime).toLocaleTimeString('he-IL', {hour:'2-digit', minute:'2-digit'})}
                        </span>
                        {isFuture && <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded ml-2 font-bold relative -top-1">עתידי</span>}
                      </td>
                      <td className="p-5 font-black text-lg text-zinc-800">{w.traineeName}</td>
                      <td className="p-5 font-bold text-zinc-600">
                         {isMember ? (
                           <div className="flex items-center gap-2 text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg inline-flex"><CreditCard size={16}/> מנוי עצמאי</div>
                         ) : (
                           <div className="flex items-center gap-3">
                             {currentTrainer?.profilePicBase64 ? <img src={currentTrainer.profilePicBase64} className="w-8 h-8 rounded-full object-cover border border-zinc-200" /> : <div className="w-8 h-8 bg-zinc-100 rounded-full flex items-center justify-center border border-zinc-200"><Users size={14} className="text-zinc-400"/></div>}
                             {w.trainerName}
                           </div>
                         )}
                      </td>
                      <td className="p-5 font-medium text-zinc-600">{isMember ? '-' : WORKOUT_TYPES[w.type]}</td>
                      <td className="p-5 font-black text-amber-600">{isMember ? '-' : `₪${w.price}`}</td>
                      <td className="p-5">
                        <div className="flex justify-center gap-2">
                           {!isMember && <button onClick={() => setWorkoutModal({ mode: 'edit', data: w })} className="p-2.5 text-zinc-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors shadow-sm border border-transparent hover:border-blue-100" title="ערוך אימון"><Edit2 size={18}/></button>}
                           <button onClick={() => setDeleteConfirmId(w.id)} className="p-2.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors shadow-sm border border-transparent hover:border-red-100" title="מחק אימון"><Trash2 size={18}/></button>
                        </div>
                      </td>
                    </tr>
                  )})
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- TAB: REPORTS --- */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-[2rem] shadow-lg border border-zinc-100 overflow-hidden">
          <div className="bg-zinc-50 p-4 border-b border-zinc-200 flex gap-4">
            <button onClick={() => setReportType('trainers')} className={`flex-1 py-3 px-6 rounded-xl font-black text-lg transition-all shadow-sm ${reportType === 'trainers' ? 'bg-white text-amber-600 border-2 border-amber-400' : 'bg-zinc-200 text-zinc-500 border-2 border-transparent hover:bg-zinc-300'}`}>
              דוח כספי - מאמנים
            </button>
            <button onClick={() => setReportType('members')} className={`flex-1 py-3 px-6 rounded-xl font-black text-lg transition-all shadow-sm ${reportType === 'members' ? 'bg-white text-indigo-600 border-2 border-indigo-400' : 'bg-zinc-200 text-zinc-500 border-2 border-transparent hover:bg-zinc-300'}`}>
              דוח כניסות - מנויים
            </button>
          </div>

          <div className="p-6 md:p-8 border-b border-zinc-100 bg-white flex justify-between items-end flex-wrap gap-4">
            <div>
              <h2 className={`text-2xl md:text-3xl font-black ${reportType === 'trainers' ? 'text-zinc-900' : 'text-indigo-900'}`}>
                {reportType === 'trainers' ? 'דוחות כספיים - מאמנים' : 'דוחות מעקב כניסות - מנויים'}
              </h2>
              <p className="text-zinc-500 font-medium mt-1">
                {reportType === 'trainers' ? 'סינון דינמי וייצוא נתונים פיננסיים למאמנים' : 'מעקב מדויק אחר כניסות מנויים למתחם, תאריכים ושעות'}
              </p>
            </div>
            <div className="flex gap-3">
              <button onClick={generateAndPrintReport} className={`bg-red-50 hover:bg-red-100 text-red-600 border-red-200 font-bold py-3 px-4 rounded-xl shadow-sm transition-transform active:scale-95 flex items-center gap-2 border`}>
                <FileText size={20} /> פתיחת מסך הדפסה / PDF
              </button>
              <button onClick={handleExportCSV} className="bg-emerald-50 hover:bg-emerald-100 text-emerald-600 font-bold py-3 px-4 rounded-xl shadow-sm transition-transform active:scale-95 flex items-center gap-2 border border-emerald-200">
                <FileSpreadsheet size={20} /> ייצוא לאקסל
              </button>
            </div>
          </div>

          <div className={`p-6 border-b border-zinc-100 flex flex-wrap gap-6 items-end relative z-10 ${reportType === 'trainers' ? 'bg-amber-50/30' : 'bg-indigo-50/30'}`}>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-bold text-zinc-600 mb-2">מתאריך</label>
              <ILDateInput name="startDate" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full p-3.5 border-2 border-zinc-200 rounded-xl focus:border-blue-500 outline-none font-bold text-zinc-800 bg-white hover:bg-zinc-50 transition-colors" />
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-bold text-zinc-600 mb-2">עד תאריך</label>
              <ILDateInput name="endDate" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full p-3.5 border-2 border-zinc-200 rounded-xl focus:border-blue-500 outline-none font-bold text-zinc-800 bg-white hover:bg-zinc-50 transition-colors" />
            </div>
            <div className="flex-[2] min-w-[250px]">
              <label className="block text-sm font-bold text-zinc-600 mb-2">
                {reportType === 'trainers' ? 'בחר מאמן' : 'בחר מנוי'}
              </label>
              {reportType === 'trainers' ? (
                <SearchableSelect items={trainers} selectedId={reportTrainerId} onChange={setReportTrainerId} placeholder="חפש מאמן..." allowAll={true} />
              ) : (
                <SearchableSelect items={members} selectedId={reportMemberId} onChange={setReportMemberId} placeholder="חפש מנוי..." allowAll={true} />
              )}
            </div>
          </div>

          <div className="overflow-x-auto relative z-0">
            {reportType === 'trainers' && rangeWorkouts.length > 0 && (
              <div className="flex flex-wrap gap-4 mb-6 mt-6 px-6">
                <div className="flex-1 min-w-[120px] bg-white p-4 rounded-xl border border-zinc-200 shadow-sm text-center">
                  <div className="text-zinc-500 font-bold text-sm">אימונים יחידים</div>
                  <div className="text-2xl font-black text-zinc-800">{totalSingle}</div>
                </div>
                <div className="flex-1 min-w-[120px] bg-white p-4 rounded-xl border border-zinc-200 shadow-sm text-center">
                  <div className="text-zinc-500 font-bold text-sm">זוגיים</div>
                  <div className="text-2xl font-black text-zinc-800">{totalDouble}</div>
                </div>
                <div className="flex-1 min-w-[120px] bg-white p-4 rounded-xl border border-zinc-200 shadow-sm text-center">
                  <div className="text-zinc-500 font-bold text-sm">שלישיות</div>
                  <div className="text-2xl font-black text-zinc-800">{totalTriple}</div>
                </div>
                <div className="flex-1 min-w-[150px] bg-blue-50 p-4 rounded-xl border border-blue-200 shadow-sm text-center">
                  <div className="text-blue-700 font-bold text-sm">סה"כ אימונים</div>
                  <div className="text-3xl font-black text-blue-700">{grandTotalWorkouts}</div>
                </div>
                {reportTrainerId !== 'all' && (
                  <div className="flex-1 min-w-[150px] bg-amber-50 p-4 rounded-xl border border-amber-200 shadow-sm text-center">
                    <div className="text-amber-700 font-bold text-sm">סה"כ הכנסות</div>
                    <div className="text-3xl font-black text-amber-600">₪{grandTotalRevenue}</div>
                  </div>
                )}
              </div>
            )}
            
            {reportType === 'trainers' ? (
              reportTrainerId === 'all' ? (
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-zinc-100/50 text-zinc-500 text-sm uppercase tracking-wide">
                      <th className="p-5 font-bold">שם מאמן</th>
                      <th className="p-5 font-bold">יחיד (35₪)</th>
                      <th className="p-5 font-bold">זוגיים (50₪)</th>
                      <th className="p-5 font-bold">שלישייה (65₪)</th>
                      <th className="p-5 font-bold text-blue-600">סה"כ אימונים</th>
                      <th className="p-5 font-black text-zinc-900">לתשלום</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(reportByTrainer).length === 0 ? (
                      <tr><td colSpan="6" className="text-center p-16 text-zinc-400 font-medium text-lg">אין נתוני אימונים לטווח זה.</td></tr>
                    ) : (
                      Object.values(reportByTrainer).map((report, idx) => (
                        <tr key={idx} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                          <td className="p-5 font-black text-zinc-800 text-lg flex items-center gap-3">
                             <div className="w-8 h-8 bg-zinc-100 rounded-full flex items-center justify-center border border-zinc-200"><Users size={14} className="text-zinc-400"/></div>
                             {report.name}
                          </td>
                          <td className="p-5 text-lg text-zinc-500 font-medium">{report.details.single}</td>
                          <td className="p-5 text-lg text-zinc-500 font-medium">{report.details.double}</td>
                          <td className="p-5 text-lg text-zinc-500 font-medium">{report.details.triple}</td>
                          <td className="p-5 font-black text-lg text-blue-600 bg-blue-50/30">{report.count}</td>
                          <td className="p-5 font-black text-2xl text-amber-600 bg-amber-50/30">₪{report.totalRevenue}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-zinc-100/50 text-zinc-500 text-sm uppercase tracking-wide">
                      <th className="p-5 font-bold">תאריך ושעה</th>
                      <th className="p-5 font-bold">שם מתאמן</th>
                      <th className="p-5 font-bold">סוג אימון</th>
                      <th className="p-5 font-black text-zinc-900">תעריף</th>
                      <th className="p-5 font-bold text-center">פעולות</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rangeWorkouts.length === 0 ? (
                      <tr><td colSpan="5" className="text-center p-16 text-zinc-400 font-medium text-lg">לא נמצאו אימונים למאמן זה בטווח הנבחר.</td></tr>
                    ) : (
                      rangeWorkouts.map(w => {
                        const wDate = new Date(w.startTime);
                        return (
                          <tr key={w.id} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                            <td className="p-5">
                              <div className="font-bold text-zinc-800">{formatIL(w.startTime)}</div>
                              <div className="text-sm text-zinc-500 font-medium">{wDate.toLocaleTimeString('he-IL', {hour: '2-digit', minute:'2-digit'})}</div>
                            </td>
                            <td className="p-5 font-black text-zinc-800 text-lg">{w.traineeName}</td>
                            <td className="p-5 text-zinc-600 font-medium">{WORKOUT_TYPES[w.type]}</td>
                            <td className="p-5 font-black text-xl text-amber-600">₪{w.price}</td>
                            <td className="p-5">
                              <div className="flex justify-center gap-2">
                                 <button onClick={() => setWorkoutModal({ mode: 'edit', data: w })} className="p-2.5 text-zinc-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors shadow-sm border border-transparent hover:border-blue-100" title="ערוך אימון"><Edit2 size={18}/></button>
                                 <button onClick={() => setDeleteConfirmId(w.id)} className="p-2.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors shadow-sm border border-transparent hover:border-red-100" title="מחק אימון"><Trash2 size={18}/></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {rangeWorkouts.length > 0 && (
                    <tfoot>
                      <tr className="bg-zinc-900 text-white">
                        <td colSpan="3" className="p-6 font-black text-2xl text-left">סה"כ תגמול למאמן:</td>
                        <td colSpan="2" className="p-6 font-black text-3xl text-amber-400">₪{rangeWorkouts.reduce((sum, w) => sum + w.price, 0)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              )
            ) : (
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-indigo-50/50 text-indigo-800 text-sm uppercase tracking-wide">
                    <th className="p-5 font-bold">תאריך</th>
                    <th className="p-5 font-bold">יום בשבוע</th>
                    <th className="p-5 font-bold">שעת כניסה</th>
                    <th className="p-5 font-bold">שם המנוי</th>
                    <th className="p-5 font-bold">תעודת זהות</th>
                    <th className="p-5 font-bold">סטטוס כיום</th>
                  </tr>
                </thead>
                <tbody>
                  {memberWorkouts.length === 0 ? (
                    <tr><td colSpan="6" className="text-center p-16 text-indigo-400 font-medium text-lg">לא נמצאו כניסות מנויים בטווח זה.</td></tr>
                  ) : (
                    memberWorkouts.map(w => {
                      const wDate = new Date(w.startTime);
                      const dayName = HEBREW_DAYS[wDate.getDay()];
                      const actualMember = members.find(m => m.id === w.memberId || m.fullName === w.traineeName);
                      const isActive = actualMember ? actualMember.isActive !== false : false;

                      return (
                        <tr key={w.id} className="border-b border-indigo-50 hover:bg-indigo-50/30 transition-colors">
                          <td className="p-5 font-bold text-zinc-800 text-lg">{formatIL(w.startTime)}</td>
                          <td className="p-5 text-zinc-600 font-medium text-lg">{dayName}</td>
                          <td className="p-5 font-black text-indigo-600 text-xl">{wDate.toLocaleTimeString('he-IL', {hour: '2-digit', minute:'2-digit'})}</td>
                          <td className="p-5 font-bold text-zinc-800 text-lg">{w.traineeName}</td>
                          <td className="p-5 text-zinc-500 font-mono tracking-wider">{w.memberId || '-'}</td>
                          <td className="p-5">
                             {actualMember ? (
                               <span className={`px-3 py-1 rounded-full text-sm font-bold ${isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                 {isActive ? 'פעיל' : 'לא פעיל'}
                               </span>
                             ) : (
                               <span className="text-zinc-400 text-sm font-medium">לא ידוע</span>
                             )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* --- TAB: TRAINERS --- */}
      {activeTab === 'trainers' && (
        <div className="bg-white rounded-[2rem] shadow-lg border border-zinc-100 p-6 md:p-8">
          <div className="flex justify-between items-center mb-8 flex-wrap gap-4">
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-zinc-900">צוות המאמנים</h2>
              <p className="text-zinc-500 font-medium mt-1">ניהול פרטים אישיים, תוקף תעודות וסטטוס פעילות</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setPasteImportModal(true)} className="bg-white border-2 border-zinc-200 text-zinc-700 hover:bg-zinc-50 font-bold py-3.5 px-6 rounded-xl flex items-center gap-2 shadow-sm transition-transform active:scale-95">
                <FileSpreadsheet size={20} className="text-zinc-400" /> הדבק רשימה מאקסל
              </button>
              <button onClick={() => setSelectedTrainer({ id: '', fullName: '', phone: '', birthDate: '', firstAidExpiry: '', isActive: true, hasPaid: true })} className="bg-zinc-900 hover:bg-black text-white font-bold py-3.5 px-6 rounded-xl flex items-center gap-2 shadow-lg transition-transform active:scale-95">
                <UserPlus size={20} className="text-amber-400" /> מאמן חדש
              </button>
            </div>
          </div>
          
          <div className="mb-8 flex flex-wrap gap-4 items-center">
            <div className="relative group flex-1 min-w-[250px]">
              <input type="text" placeholder="חיפוש מאמן לפי שם, ת.ז. או טלפון..." value={trainerSearchTerm} onChange={e => setTrainerSearchTerm(e.target.value)} className="w-full p-4 pl-12 border-2 border-zinc-200 rounded-xl outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/20 font-bold transition-all text-zinc-900 shadow-sm bg-zinc-50 focus:bg-white" />
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-amber-500 transition-colors pointer-events-none" size={20} />
            </div>
            
            <div className="bg-zinc-100 p-1.5 rounded-xl border border-zinc-200 flex gap-1 shadow-sm">
              <button onClick={() => setTrainerFilterStatus('active')} className={`px-6 py-3 rounded-lg font-bold text-sm transition-all ${trainerFilterStatus === 'active' ? 'bg-white text-emerald-600 shadow-sm border border-zinc-200' : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'}`}>פעילים בלבד</button>
              <button onClick={() => setTrainerFilterStatus('all')} className={`px-6 py-3 rounded-lg font-bold text-sm transition-all ${trainerFilterStatus === 'all' ? 'bg-white text-amber-600 shadow-sm border border-zinc-200' : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'}`}>כל המאמנים</button>
              <button onClick={() => setTrainerFilterStatus('inactive')} className={`px-6 py-3 rounded-lg font-bold text-sm transition-all ${trainerFilterStatus === 'inactive' ? 'bg-white text-red-600 shadow-sm border border-zinc-200' : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'}`}>לא פעילים</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {displayedTrainers.map(t => {
              const isActive = t.isActive !== false;
              let isWarning = false;
              if (isActive && t.firstAidExpiry) {
                const daysLeft = Math.ceil((new Date(t.firstAidExpiry) - new Date()) / (1000 * 60 * 60 * 24));
                isWarning = daysLeft <= 30;
              }
              return (
              <div key={t.id} className={`${isActive ? 'bg-zinc-50 hover:border-amber-300 hover:shadow-xl' : 'bg-zinc-100 opacity-60 grayscale'} border border-zinc-200 rounded-[1.5rem] p-6 relative group transition-all flex flex-col items-center text-center`}>
                <div className="absolute top-4 left-4 flex gap-2">
                  <button onClick={() => setSelectedTrainer(t)} className="bg-white p-2 text-zinc-400 hover:text-blue-500 rounded-xl shadow-sm border border-zinc-200 transition-colors" title="ערוך"><Edit2 size={16}/></button>
                  <button onClick={() => setDeleteEntityConfirm({ collection: 'trainers', id: t.id, name: t.fullName })} className="bg-white p-2 text-zinc-400 hover:text-red-500 rounded-xl shadow-sm border border-zinc-200 transition-colors" title="מחק מאמן לצמיתות"><Trash2 size={16}/></button>
                  <button onClick={() => { updateDoc(doc(db, 'trainers', t.id), { isActive: t.isActive===false?true:false }); }} className={`p-2 rounded-xl shadow-sm border transition-colors ${isActive ? 'bg-white text-zinc-400 hover:text-red-500 border-zinc-200' : 'bg-zinc-800 text-green-400 border-zinc-700'}`} title={isActive ? 'הפוך ללא פעיל' : 'הפעל מחדש'}><Power size={16}/></button>
                </div>
                
                <div className={`w-24 h-24 rounded-full flex items-center justify-center shadow-inner mb-4 border-4 overflow-hidden ${!isActive ? 'border-zinc-300 text-zinc-300' : isWarning ? 'border-red-100 bg-red-50 text-red-500' : 'border-white bg-zinc-100 text-zinc-400 group-hover:border-amber-100'}`}>
                  {t.profilePicBase64 ? <img src={t.profilePicBase64} className="w-full h-full object-cover" /> : <Users size={36} />}
                </div>
                
                <h3 className="text-2xl font-black text-zinc-800 mb-1">{t.fullName}</h3>
                <div className="flex gap-2 mb-4">
                  <span className="text-zinc-500 text-xs font-bold bg-zinc-200/50 px-2.5 py-1 rounded-md">ת.ז: {t.id}</span>
                  {!isActive && <span className="text-zinc-500 text-xs font-bold bg-zinc-300 px-2.5 py-1 rounded-md">לא פעיל</span>}
                </div>

                <div className="w-full bg-white p-4 rounded-xl text-sm space-y-3 border border-zinc-100 shadow-sm text-right flex flex-col">
                  <div className="flex justify-between items-center"><span className="text-zinc-500">טלפון:</span><span className="font-bold text-zinc-800">{t.phone || '-'}</span></div>
                  <div className="w-full h-px bg-zinc-100"></div>
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-500">תוקף ע"ר:</span>
                    <span className={`font-bold px-2 py-0.5 rounded ${isWarning ? 'bg-red-100 text-red-700' : 'text-zinc-800'}`}>{formatIL(t.firstAidExpiry) || '-'}</span>
                  </div>
                  
                  <div className="flex justify-between items-center mt-2 pt-2 border-t border-zinc-100">
                    <span className="text-zinc-500 font-bold">תשלום חודש קודם:</span>
                    <button onClick={() => { updateDoc(doc(db, 'trainers', t.id), { hasPaid: t.hasPaid===false?true:false }); }} className={`font-black px-2.5 py-1 rounded transition-colors ${t.hasPaid !== false ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-red-100 text-red-700 hover:bg-red-200'}`} title="לחץ כדי לשנות סטטוס תשלום">{t.hasPaid !== false ? 'שולם ✓' : 'חוב פתוח ✗'}</button>
                  </div>
                  
                  {(t.firstAidDocBase64 || t.instructorDocBase64) && (
                     <div className="pt-2 mt-2 border-t border-zinc-100 flex gap-2">
                       {t.firstAidDocBase64 && <button onClick={() => { const w = window.open(); w.document.write(`<img src="${t.firstAidDocBase64}" style="max-width:100%;"/>`); }} className="flex-1 flex items-center justify-center gap-1 text-xs font-bold bg-zinc-100 text-zinc-600 p-2 rounded-lg hover:bg-zinc-200 transition-colors"><FileCheck size={14}/> ת. ע"ר</button>}
                       {t.instructorDocBase64 && <button onClick={() => { const w = window.open(); w.document.write(`<img src="${t.instructorDocBase64}" style="max-width:100%;"/>`); }} className="flex-1 flex items-center justify-center gap-1 text-xs font-bold bg-zinc-100 text-zinc-600 p-2 rounded-lg hover:bg-zinc-200 transition-colors"><FileCheck size={14}/> ת. מדריך</button>}
                     </div>
                  )}
                </div>
              </div>
            )})}
            {displayedTrainers.length === 0 && (
              <div className="col-span-full text-center p-16 bg-zinc-50 rounded-[2rem] border-2 border-dashed border-zinc-200">
                <Users size={48} className="mx-auto text-zinc-300 mb-4" />
                <p className="text-xl font-bold text-zinc-500">לא נמצאו מאמנים תואמים לחיפוש.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- TAB: MEMBERS --- */}
      {activeTab === 'members' && (
        <div className="bg-white rounded-[2rem] shadow-lg border border-zinc-100 p-6 md:p-8">
          <div className="flex justify-between items-center mb-8 flex-wrap gap-4">
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-indigo-900">מערכת מנויים</h2>
              <p className="text-zinc-500 font-medium mt-1">ניהול פרטי מנויים, כתובות ותוקף מנוי</p>
            </div>
            <button onClick={() => setSelectedMember({ id: '', fullName: '', phone: '', address: '', expiryDate: '', isActive: true })} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-6 rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-transform active:scale-95">
              <PlusCircle size={20} className="text-indigo-200" /> מנוי חדש
            </button>
          </div>
          
          <div className="mb-8 flex flex-wrap gap-4 items-center">
            <div className="relative group flex-1 min-w-[250px]">
              <input type="text" placeholder="חיפוש מנוי לפי שם, ת.ז. או טלפון..." value={memberSearchTerm} onChange={e => setMemberSearchTerm(e.target.value)} className="w-full p-4 pl-12 border-2 border-zinc-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 font-bold transition-all text-zinc-900 shadow-sm bg-zinc-50 focus:bg-white" />
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-indigo-500 transition-colors pointer-events-none" size={20} />
            </div>
            
            <div className="bg-zinc-100 p-1.5 rounded-xl border border-zinc-200 flex gap-1 shadow-sm">
              <button onClick={() => setMemberFilterStatus('active')} className={`px-6 py-3 rounded-lg font-bold text-sm transition-all ${memberFilterStatus === 'active' ? 'bg-white text-emerald-600 shadow-sm border border-zinc-200' : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'}`}>פעילים בלבד</button>
              <button onClick={() => setMemberFilterStatus('all')} className={`px-6 py-3 rounded-lg font-bold text-sm transition-all ${memberFilterStatus === 'all' ? 'bg-white text-indigo-600 shadow-sm border border-zinc-200' : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'}`}>כל המנויים</button>
              <button onClick={() => setMemberFilterStatus('inactive')} className={`px-6 py-3 rounded-lg font-bold text-sm transition-all ${memberFilterStatus === 'inactive' ? 'bg-white text-red-600 shadow-sm border border-zinc-200' : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'}`}>לא פעילים</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {displayedMembers.map(m => {
              const isActive = m.isActive !== false;
              let isExpired = false;
              if (isActive && m.expiryDate) { isExpired = new Date(m.expiryDate).setHours(0,0,0,0) < new Date().setHours(0,0,0,0); }
              return (
              <div key={m.id} className={`${isActive ? 'bg-indigo-50/30 hover:border-indigo-300 hover:shadow-xl' : 'bg-zinc-100 opacity-60 grayscale'} border border-zinc-200 rounded-[1.5rem] p-6 relative group transition-all flex flex-col items-center text-center`}>
                <div className="absolute top-4 left-4 flex gap-2">
                  <button onClick={() => setSelectedMember(m)} className="bg-white p-2 text-zinc-400 hover:text-indigo-500 rounded-xl shadow-sm border border-zinc-200 transition-colors" title="ערוך"><Edit2 size={16}/></button>
                  <button onClick={() => setDeleteEntityConfirm({ collection: 'members', id: m.id, name: m.fullName })} className="bg-white p-2 text-zinc-400 hover:text-red-500 rounded-xl shadow-sm border border-zinc-200 transition-colors" title="מחק מנוי לצמיתות"><Trash2 size={16}/></button>
                  <button onClick={() => { updateDoc(doc(db, 'members', m.id), { isActive: m.isActive===false?true:false }); }} className={`p-2 rounded-xl shadow-sm border transition-colors ${isActive ? 'bg-white text-zinc-400 hover:text-red-500 border-zinc-200' : 'bg-zinc-800 text-green-400 border-zinc-700'}`} title={isActive ? 'הפוך ללא פעיל' : 'הפעל מחדש'}><Power size={16}/></button>
                </div>
                
                <div className={`w-24 h-24 rounded-full flex items-center justify-center shadow-inner mb-4 border-4 overflow-hidden ${!isActive ? 'border-zinc-300 text-zinc-300' : isExpired ? 'border-red-100 bg-red-50 text-red-500' : 'border-white bg-indigo-100 text-indigo-400 group-hover:border-indigo-200'}`}>
                  {m.profilePicBase64 ? <img src={m.profilePicBase64} className="w-full h-full object-cover" /> : <Contact size={36} />}
                </div>
                
                <h3 className="text-2xl font-black text-zinc-800 mb-1">{m.fullName}</h3>
                <div className="flex gap-2 mb-4">
                  <span className="text-zinc-500 text-xs font-bold bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-md">ת.ז: {m.id}</span>
                  {!isActive && <span className="text-zinc-500 text-xs font-bold bg-zinc-300 px-2.5 py-1 rounded-md">לא פעיל</span>}
                </div>

                <div className="w-full bg-white p-4 rounded-xl text-sm space-y-3 border border-zinc-100 shadow-sm text-right">
                  <div className="flex justify-between items-center"><span className="text-zinc-500">טלפון:</span><span className="font-bold text-zinc-800">{m.phone || '-'}</span></div>
                  <div className="flex justify-between items-center"><span className="text-zinc-500">כתובת:</span><span className="font-bold text-zinc-800 truncate max-w-[120px]" title={m.address}>{m.address || '-'}</span></div>
                  <div className="w-full h-px bg-zinc-100"></div>
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-500">תוקף מנוי:</span>
                    <span className={`font-bold px-2 py-0.5 rounded ${isExpired ? 'bg-red-100 text-red-700' : 'text-emerald-700 bg-emerald-50'}`}>{formatIL(m.expiryDate) || '-'}</span>
                  </div>
                </div>
              </div>
            )})}
            {displayedMembers.length === 0 && (
              <div className="col-span-full text-center p-16 bg-zinc-50 rounded-[2rem] border-2 border-dashed border-zinc-200">
                <Filter size={48} className="mx-auto text-zinc-300 mb-4" />
                <p className="text-xl font-bold text-zinc-500">לא נמצאו מנויים התואמים לסינון או לחיפוש.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- MODALS --- */}
      
      {/* Password Change Modal */}
      {showPwdModal && (
         <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-[2rem] w-full max-w-sm p-8 text-center shadow-2xl animate-in zoom-in duration-200">
               <div className="w-20 h-20 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-6"><Lock size={40} /></div>
               <h3 className="text-2xl font-black text-zinc-900 mb-2">שינוי סיסמת מנהל</h3>
               <p className="text-zinc-500 font-medium mb-6">הקלד את הסיסמה החדשה לגישה למערכת הניהול.</p>
               <input type="text" value={newPwdInput} onChange={(e) => setNewPwdInput(e.target.value)} className="w-full text-center text-3xl font-black p-4 border-2 border-zinc-200 rounded-2xl mb-6 focus:outline-none focus:border-blue-500 transition-colors" placeholder="הקלד כאן..." dir="ltr"/>
               <div className="flex gap-4">
                 <button onClick={() => setShowPwdModal(false)} className="flex-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 py-3 rounded-xl font-bold transition-colors">ביטול</button>
                 <button onClick={handleChangePassword} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-black transition-colors shadow-lg shadow-blue-500/30">שמור סיסמה</button>
               </div>
            </div>
         </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
           <div className="bg-white rounded-[2rem] w-full max-w-sm p-8 text-center shadow-2xl animate-in zoom-in duration-200">
              <div className="w-20 h-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6"><AlertTriangle size={40} /></div>
              <h3 className="text-2xl font-black text-zinc-900 mb-2">מחיקת אימון</h3>
              <p className="text-zinc-500 font-medium mb-8">האם אתה בטוח שברצונך למחוק אימון זה לצמיתות? לא ניתן יהיה לשחזר את המידע לאחר מכן.</p>
              <div className="flex gap-4">
                <button onClick={() => setDeleteConfirmId(null)} className="flex-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 py-3 rounded-xl font-bold transition-colors">ביטול</button>
                <button onClick={executeDeleteWorkout} className="flex-1 bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl font-black transition-colors shadow-lg shadow-red-500/30">מחק אימון</button>
              </div>
           </div>
        </div>
      )}

      {/* Delete Entity Confirmation Modal (Trainers/Members) */}
      {deleteEntityConfirm && (
        <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
           <div className="bg-white rounded-[2rem] w-full max-w-sm p-8 text-center shadow-2xl animate-in zoom-in duration-200">
              <div className="w-20 h-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6"><AlertTriangle size={40} /></div>
              <h3 className="text-2xl font-black text-zinc-900 mb-2">מחיקת {deleteEntityConfirm.collection === 'trainers' ? 'מאמן' : 'מנוי'}</h3>
              <p className="text-zinc-500 font-medium mb-8">האם אתה בטוח שברצונך למחוק את <strong className="text-zinc-800">{deleteEntityConfirm.name}</strong> לצמיתות? פעולה זו בלתי הפיכה ולא ניתנת לשחזור.</p>
              <div className="flex gap-4">
                <button onClick={() => setDeleteEntityConfirm(null)} className="flex-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 py-3 rounded-xl font-bold transition-colors">ביטול</button>
                <button onClick={executeDeleteEntity} className="flex-1 bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl font-black transition-colors shadow-lg shadow-red-500/30">מחק לצמיתות</button>
              </div>
           </div>
        </div>
      )}

      {/* מודל ייבוא בהדבקה */}
      {pasteImportModal && (
        <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[2rem] w-full max-w-2xl overflow-hidden relative border border-zinc-200 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="bg-zinc-50 border-b border-zinc-100 p-6 flex justify-between items-center">
              <h2 className="text-2xl font-black text-zinc-800 flex items-center gap-3"><FileSpreadsheet className="text-amber-500"/> העתק-הדבק רשימת מאמנים</h2>
              <button type="button" onClick={() => {setPasteImportModal(false); setPasteText('');}} className="text-zinc-400 hover:bg-zinc-200 p-2 rounded-full transition-colors"><X size={24}/></button>
            </div>
            <div className="p-6 flex-1 overflow-y-auto">
              <div className="bg-amber-50 text-amber-800 p-4 rounded-xl mb-4 text-sm font-bold border border-amber-100">
                הוראות: פתח את קובץ ה-Excel (או ה-CSV), עשה העתק (Ctrl+C) לתוכן, והדבק (Ctrl+V) בתיבה שלמטה. המערכת תסדר את הכל!
              </div>
              <textarea value={pasteText} onChange={e => setPasteText(e.target.value)} placeholder="הדבק את הנתונים שלך כאן..." className="w-full h-64 p-4 border-2 border-zinc-200 rounded-xl font-mono text-left focus:border-amber-500 outline-none transition-colors" dir="ltr" />
            </div>
            <div className="p-6 bg-zinc-50 border-t border-zinc-100 flex gap-3">
              <button onClick={handlePasteImport} disabled={uploadingDoc || !pasteText.trim()} className={`flex-1 ${uploadingDoc || !pasteText.trim() ? 'bg-zinc-300' : 'bg-zinc-900 hover:bg-black'} text-amber-400 py-4 rounded-xl text-lg font-black shadow-md transition-colors`}>{uploadingDoc ? 'מעבד נתונים...' : 'הפעל ייבוא מערכת'}</button>
            </div>
          </div>
        </div>
      )}

      {cropSrc && (
        <ImageCropper src={cropSrc} onComplete={(base64) => { if (selectedTrainer) setSelectedTrainer({...selectedTrainer, profilePicBase64: base64}); if (selectedMember) setSelectedMember({...selectedMember, profilePicBase64: base64}); setCropSrc(null); }} onCancel={() => setCropSrc(null)} />
      )}

      {/* הוספת/עריכת אימון ידני */}
      {workoutModal && (
        <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
           <form onSubmit={handleSaveWorkout} className="bg-white rounded-[2rem] w-full max-w-lg overflow-visible shadow-2xl relative border border-zinc-200">
              <div className="bg-zinc-50 border-b border-zinc-100 p-6 flex justify-between items-center rounded-t-[2rem]">
                <h2 className="text-2xl font-black text-zinc-800 flex items-center gap-3">
                  {workoutModal.mode === 'edit' ? <Edit2 className="text-amber-500"/> : <PlusCircle className="text-amber-500"/>} 
                  {workoutModal.mode === 'edit' ? 'עריכת אימון היסטורי' : 'הוספת אימון ידני'}
                </h2>
                <button type="button" onClick={()=>setWorkoutModal(null)} className="text-zinc-400 hover:bg-zinc-200 p-2 rounded-full transition-colors"><X size={24}/></button>
              </div>
              <div className="p-8 space-y-5">
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">שם מתאמן</label>
                  <input name="traineeName" required defaultValue={workoutModal.data.traineeName} className="w-full p-4 border-2 border-zinc-200 rounded-xl font-bold focus:border-amber-500 outline-none bg-zinc-50 hover:bg-white transition-colors" />
                </div>
                <div>
                  <SearchableSelect items={trainers} selectedId={workoutModal.data.trainerId} onChange={(id) => setWorkoutModal({...workoutModal, data: {...workoutModal.data, trainerId: id}})} allowAll={false} placeholder="חפש ובחר מאמן אחראי..." />
                  <input type="hidden" name="trainerId" value={workoutModal.data.trainerId} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-zinc-700 mb-2">סוג אימון</label>
                    <select name="type" defaultValue={workoutModal.data.type} className="w-full p-4 border-2 border-zinc-200 rounded-xl font-bold focus:border-amber-500 outline-none bg-zinc-50 hover:bg-white transition-colors cursor-pointer">
                      {Object.entries(WORKOUT_TYPES).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-zinc-700 mb-2">משך (דקות)</label>
                    <select name="duration" defaultValue={workoutModal.data.duration} className="w-full p-4 border-2 border-zinc-200 rounded-xl font-bold focus:border-amber-500 outline-none bg-zinc-50 hover:bg-white transition-colors cursor-pointer">
                      <option value="45">45</option><option value="60">60</option><option value="90">90</option><option value="120">120</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">תאריך ושעת התחלה</label>
                  <input type="datetime-local" name="startTime" required defaultValue={getDatetimeLocalStr(workoutModal.data.startTime)} className="w-full p-4 border-2 border-zinc-200 rounded-xl font-bold focus:border-amber-500 outline-none bg-zinc-50 hover:bg-white transition-colors cursor-pointer text-left" dir="ltr" />
                </div>
              </div>
              <div className="p-6 bg-zinc-50 border-t border-zinc-100 flex gap-3 rounded-b-[2rem]">
                <button type="submit" className="flex-1 bg-zinc-900 hover:bg-black text-amber-400 py-4 rounded-xl text-lg font-black shadow-md transition-colors">{workoutModal.mode === 'edit' ? 'שמור שינויים' : 'הוסף למערכת'}</button>
                <button type="button" onClick={()=>setWorkoutModal(null)} className="flex-1 bg-white border-2 border-zinc-200 hover:bg-zinc-100 text-zinc-800 py-4 rounded-xl text-lg font-bold transition-colors">ביטול</button>
              </div>
           </form>
        </div>
      )}

      {/* הוספת/עריכת מאמן */}
      {selectedTrainer && (
        <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm flex items-center justify-center z-40 p-4" dir="rtl">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-xl overflow-hidden relative border border-zinc-200 max-h-[95vh] overflow-y-auto scrollbar-hide">
            <div className="bg-zinc-950 text-white p-6 flex justify-between items-center border-b border-zinc-800 sticky top-0 z-10">
              <h2 className="text-2xl font-black text-amber-400 flex items-center gap-3"><UserPlus/> {selectedTrainer.id ? 'עריכת פרטי מאמן' : 'הוספת מאמן חדש'}</h2>
              <button type="button" onClick={() => setSelectedTrainer(null)} className="hover:bg-zinc-800 text-zinc-400 hover:text-white p-2 rounded-full transition-colors"><X size={24} /></button>
            </div>
            
            <form onSubmit={handleSaveTrainer} className="p-6 md:p-8 space-y-6">
              <div className="flex items-center gap-4 mb-6 bg-zinc-50 p-4 rounded-2xl border border-zinc-200">
                <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center overflow-hidden border-4 border-white shadow-md flex-shrink-0 relative">
                  {selectedTrainer.profilePicBase64 ? <img src={selectedTrainer.profilePicBase64} className="w-full h-full object-cover"/> : <Users size={32} className="text-zinc-300"/>}
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-bold text-zinc-700 mb-1 flex items-center gap-2"><Camera size={16}/> תמונת פרופיל (אופציונלי)</label>
                  <input type="file" accept="image/*" onChange={handleProfilePicSelect} className="w-full text-sm text-zinc-500 file:mr-0 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-amber-100 file:text-amber-700 hover:file:bg-amber-200 cursor-pointer transition-colors"/>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">תעודת זהות (מזהה)</label>
                  <input type="text" name="id" required defaultValue={selectedTrainer.id} readOnly={!!selectedTrainer.id} className={`w-full p-4 border-2 rounded-xl outline-none focus:border-amber-500 font-bold transition-colors ${selectedTrainer.id ? 'bg-zinc-100 border-zinc-200 text-zinc-500 cursor-not-allowed' : 'bg-zinc-50 hover:bg-white border-zinc-200 text-zinc-900'}`} placeholder="9 ספרות"/>
                </div>
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">שם מלא</label>
                  <input type="text" name="fullName" required defaultValue={selectedTrainer.fullName} className="w-full p-4 border-2 border-zinc-200 rounded-xl outline-none focus:border-amber-500 bg-zinc-50 hover:bg-white text-zinc-900 font-bold transition-colors"/>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-bold text-zinc-700 mb-2">מספר טלפון</label>
                <input type="text" name="phone" defaultValue={selectedTrainer.phone} className="w-full p-4 border-2 border-zinc-200 rounded-xl outline-none focus:border-amber-500 bg-zinc-50 hover:bg-white text-zinc-900 font-bold transition-colors" placeholder="05X-XXXXXXX"/>
              </div>
              
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">תאריך לידה</label>
                  <ILDateInput name="birthDate" value={selectedTrainer.birthDate || ''} onChange={(e) => setSelectedTrainer({ ...selectedTrainer, birthDate: e.target.value })} className="w-full p-4 border-2 border-zinc-200 rounded-xl outline-none focus:border-amber-500 bg-zinc-50 hover:bg-white text-zinc-900 transition-colors cursor-pointer" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">תוקף עזרה ראשונה</label>
                  <ILDateInput name="firstAidExpiry" value={selectedTrainer.firstAidExpiry || ''} onChange={(e) => setSelectedTrainer({ ...selectedTrainer, firstAidExpiry: e.target.value })} className="w-full p-4 border-2 border-zinc-200 rounded-xl outline-none focus:border-amber-500 bg-zinc-50 hover:bg-white text-zinc-900 transition-colors cursor-pointer" />
                </div>
              </div>

              <div className="bg-zinc-50 p-4 rounded-xl border border-zinc-200 space-y-4">
                <h4 className="font-bold text-zinc-800 text-sm mb-2 flex items-center gap-2"><Upload size={16}/> העלאת תעודות (אופציונלי - קבצי תמונה בלבד)</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-zinc-500 mb-1">תעודת עזרה ראשונה</label>
                    <input type="file" accept="image/*" name="firstAidFile" className="w-full text-sm text-zinc-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-zinc-200 file:text-zinc-700 hover:file:bg-zinc-300 cursor-pointer transition-colors"/>
                    {selectedTrainer.firstAidDocBase64 && <div className="text-xs text-green-600 font-bold mt-1">✓ קובץ שמור במערכת</div>}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-500 mb-1">תעודת מדריך</label>
                    <input type="file" accept="image/*" name="instructorFile" className="w-full text-sm text-zinc-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-zinc-200 file:text-zinc-700 hover:file:bg-zinc-300 cursor-pointer transition-colors"/>
                    {selectedTrainer.instructorDocBase64 && <div className="text-xs text-green-600 font-bold mt-1">✓ קובץ שמור במערכת</div>}
                  </div>
                </div>
              </div>
              
              <button type="submit" disabled={uploadingDoc} className={`w-full ${uploadingDoc ? 'bg-zinc-400 cursor-wait' : 'bg-amber-500 hover:bg-amber-400'} text-zinc-950 text-xl font-black py-4 rounded-xl mt-4 transition-all shadow-lg shadow-amber-500/20 active:scale-95`}>
                {uploadingDoc ? 'שומר נתונים...' : 'שמור נתונים במערכת'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* הוספת/עריכת מנוי */}
      {selectedMember && (
        <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm flex items-center justify-center z-40 p-4" dir="rtl">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-xl overflow-hidden relative border border-zinc-200 max-h-[95vh] overflow-y-auto scrollbar-hide">
            <div className="bg-zinc-950 text-white p-6 flex justify-between items-center border-b border-zinc-800 sticky top-0 z-10">
              <h2 className="text-2xl font-black text-indigo-400 flex items-center gap-3"><CreditCard/> {selectedMember.id ? 'עריכת פרטי מנוי' : 'הוספת מנוי חדש'}</h2>
              <button type="button" onClick={() => setSelectedMember(null)} className="hover:bg-zinc-800 text-zinc-400 hover:text-white p-2 rounded-full transition-colors"><X size={24} /></button>
            </div>
            
            <form onSubmit={handleSaveMember} className="p-6 md:p-8 space-y-6">
              <div className="flex items-center gap-4 mb-6 bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100">
                <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center overflow-hidden border-4 border-white shadow-md flex-shrink-0 relative">
                  {selectedMember.profilePicBase64 ? <img src={selectedMember.profilePicBase64} className="w-full h-full object-cover"/> : <Contact size={32} className="text-indigo-300"/>}
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-bold text-zinc-700 mb-1 flex items-center gap-2"><Camera size={16}/> תמונת פנים (אופציונלי)</label>
                  <input type="file" accept="image/*" onChange={handleProfilePicSelect} className="w-full text-sm text-zinc-500 file:mr-0 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-indigo-100 file:text-indigo-700 hover:file:bg-indigo-200 cursor-pointer transition-colors"/>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">תעודת זהות (מזהה)</label>
                  <input type="text" name="id" required defaultValue={selectedMember.id} readOnly={!!selectedMember.id} className={`w-full p-4 border-2 rounded-xl outline-none focus:border-indigo-500 font-bold transition-colors ${selectedMember.id ? 'bg-zinc-100 border-zinc-200 text-zinc-500 cursor-not-allowed' : 'bg-zinc-50 hover:bg-white border-zinc-200 text-zinc-900'}`} placeholder="9 ספרות"/>
                </div>
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">שם מלא</label>
                  <input type="text" name="fullName" required defaultValue={selectedMember.fullName} className="w-full p-4 border-2 border-zinc-200 rounded-xl outline-none focus:border-indigo-500 bg-zinc-50 hover:bg-white text-zinc-900 font-bold transition-colors"/>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">מספר טלפון</label>
                  <input type="text" name="phone" defaultValue={selectedMember.phone} className="w-full p-4 border-2 border-zinc-200 rounded-xl outline-none focus:border-indigo-500 bg-zinc-50 hover:bg-white text-zinc-900 font-bold transition-colors" placeholder="05X-XXXXXXX"/>
                </div>
                <div>
                  <label className="block text-sm font-bold text-zinc-700 mb-2">תוקף מנוי</label>
                  <ILDateInput name="expiryDate" value={selectedMember.expiryDate || ''} onChange={(e) => setSelectedMember({ ...selectedMember, expiryDate: e.target.value })} className="w-full p-4 border-2 border-zinc-200 rounded-xl outline-none focus:border-indigo-500 bg-zinc-50 hover:bg-white text-zinc-900 transition-colors cursor-pointer" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-zinc-700 mb-2">כתובת מגורים</label>
                <input type="text" name="address" defaultValue={selectedMember.address} className="w-full p-4 border-2 border-zinc-200 rounded-xl outline-none focus:border-indigo-500 bg-zinc-50 hover:bg-white text-zinc-900 font-bold transition-colors" placeholder="רחוב, עיר"/>
              </div>
              
              <button type="submit" disabled={uploadingDoc} className={`w-full ${uploadingDoc ? 'bg-zinc-400 cursor-wait' : 'bg-indigo-600 hover:bg-indigo-700'} text-white text-xl font-black py-4 rounded-xl mt-4 transition-all shadow-lg shadow-indigo-600/30 active:scale-95`}>
                {uploadingDoc ? 'שומר נתונים...' : 'שמור מנוי במערכת'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}