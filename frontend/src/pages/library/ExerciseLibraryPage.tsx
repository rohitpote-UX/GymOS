import React, { useEffect, useState } from 'react';
import { Search, Settings, Video } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { ExerciseCards } from './ExerciseCards';
import { LibraryModals } from './LibraryModals';
import type { GymExerciseItem, GymVideoSettings } from './types';

export const ExerciseLibraryPage: React.FC = () => {
  const { user } = useAuth();
  const [exercises, setExercises] = useState<GymExerciseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'overridden' | 'platform_default' | 'no_video'>('all');
  const [selectedMuscle, setSelectedMuscle] = useState('all');

  const [activeWatchVideo, setActiveWatchVideo] = useState<GymExerciseItem | null>(null);
  const [uploadModalExercise, setUploadModalExercise] = useState<GymExerciseItem | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settings, setSettings] = useState<GymVideoSettings>({
    allow_trainer_uploads: true,
    enable_member_library: true,
    require_approval: false,
  });

  const [customVideoForm, setCustomVideoForm] = useState({
    title: '',
    provider: 'youtube',
    video_url: '',
    creator_name: '',
    attribution_text: '',
    set_as_active_override: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isOwnerOrManager = user?.role === 'gym_owner' || user?.role === 'branch_manager' || user?.role === 'super_admin';

  const fetchExercises = async () => {
    try {
      setLoading(true);
      const res = await api.get('/exercise-library');
      setExercises(res.data);
    } catch {
      toast.error('Could not load exercise library');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExercises();
    if (isOwnerOrManager) {
      api.get('/exercise-library/settings/config').then((res) => setSettings(res.data)).catch(() => {});
    }
  }, []);

  const filteredExercises = exercises.filter((ex) => {
    const matchesSearch =
      !searchQuery ||
      ex.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ex.name_mr && ex.name_mr.includes(searchQuery)) ||
      (ex.name_hi && ex.name_hi.includes(searchQuery)) ||
      (ex.code && ex.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (ex.target_muscle_group && ex.target_muscle_group.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesMuscle =
      selectedMuscle === 'all' ||
      ex.category === selectedMuscle ||
      (ex.target_muscle_group && ex.target_muscle_group.toLowerCase().includes(selectedMuscle.toLowerCase()));

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'overridden' && ex.is_overridden) ||
      (statusFilter === 'platform_default' && !ex.is_overridden && ex.resolved_video.has_playable_video) ||
      (statusFilter === 'no_video' && !ex.resolved_video.has_playable_video);

    return matchesSearch && matchesMuscle && matchesStatus;
  });

  const handleUploadCustomVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadModalExercise) return;
    try {
      setIsSubmitting(true);
      await api.post(`/exercise-library/${uploadModalExercise.id}/custom-video`, customVideoForm);
      toast.success('Gym tutorial saved! Members now see your custom demonstration.');
      setUploadModalExercise(null);
      setCustomVideoForm({
        title: '',
        provider: 'youtube',
        video_url: '',
        creator_name: user?.name || '',
        attribution_text: '',
        set_as_active_override: true,
      });
      fetchExercises();
    } catch (err) {
      toast.error(errorMessage(err) || 'Error saving video');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRestoreDefault = async (exercise: GymExerciseItem) => {
    try {
      await api.post(`/exercise-library/${exercise.id}/restore-default`);
      toast.success(`Platform default tutorial restored for ${exercise.name}`);
      fetchExercises();
    } catch (err) {
      toast.error(errorMessage(err) || 'Error restoring default');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await api.put('/exercise-library/settings/config', settings);
      toast.success('Video library settings updated successfully');
      setShowSettingsModal(false);
    } catch (err) {
      toast.error(errorMessage(err) || 'Failed to update settings');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getYouTubeId = (url: string) => {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=))([^"&?\/ ]{8,32})/);
    return match ? match[1] : null;
  };

  return (
    <div className="w-full min-w-0 p-3 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      <div className="bg-gym-card border border-gym rounded-2xl p-5 md:p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gym-red-subtle text-gym-red">Smart Video Priority</span>
            <span className="text-xs text-gym-secondary font-medium">Automatic Fallback & Zero Manual Setup</span>
          </div>
          <h1 className="text-xl md:text-2xl font-extrabold text-gym-primary flex items-center gap-2">
            <Video className="w-6 h-6 text-gym-red" />
            Exercise Video Library
          </h1>
          <p className="text-xs md:text-sm text-gym-secondary mt-1">
            Professional tutorials ready out-of-the-box. Add your gym's custom videos anytime to personalize demonstrations.
          </p>
        </div>
        {isOwnerOrManager && (
          <button onClick={() => setShowSettingsModal(true)} className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-gym text-gym-primary hover:border-gym-red text-xs font-bold transition-all cursor-pointer bg-gym-base">
            <Settings className="w-4 h-4 text-gym-secondary" />
            <span>Library Settings</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-gym pb-3">
        {[
          { id: 'all', label: 'All Exercises', count: exercises.length },
          { id: 'overridden', label: 'My Gym Custom Videos', count: exercises.filter((e) => e.is_overridden).length },
          { id: 'platform_default', label: 'Platform Tutorials', count: exercises.filter((e) => !e.is_overridden && e.resolved_video.has_playable_video).length },
          { id: 'no_video', label: 'Instructions Only', count: exercises.filter((e) => !e.resolved_video.has_playable_video).length },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id as any)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === tab.id ? 'bg-gym-red text-white shadow-[var(--ak-shadow-card)]' : 'bg-gym-card border border-gym text-gym-secondary hover:text-gym-primary'
            }`}
          >
            <span>{tab.label}</span>
            <span className={`text-[10px] px-1.5 rounded-full font-bold ${statusFilter === tab.id ? 'bg-white/20 text-white' : 'bg-gym-base text-gym-secondary'}`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      <div className="bg-gym-card border border-gym rounded-2xl p-4 shadow-xs space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gym-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search exercises by English name, मराठी नाव, हिंदी नाम, or target muscle..."
            className="w-full pl-10 pr-4 py-2 bg-gym-base border border-gym rounded-xl text-xs font-medium text-gym-primary focus:outline-none focus:border-gym-red"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {[
            { id: 'all', label: 'All Muscles' },
            { id: 'chest', label: 'Chest' },
            { id: 'back', label: 'Back' },
            { id: 'shoulders', label: 'Shoulders' },
            { id: 'biceps', label: 'Biceps' },
            { id: 'triceps', label: 'Triceps' },
            { id: 'legs', label: 'Legs' },
            { id: 'glutes', label: 'Glutes' },
            { id: 'abs_core', label: 'Abs & Core' },
            { id: 'full_body', label: 'Full Body' },
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setSelectedMuscle(pill.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedMuscle === pill.id ? 'bg-gym-primary text-gym-base' : 'bg-gym-base border border-gym text-gym-secondary hover:text-gym-primary'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      <ExerciseCards
        loading={loading}
        exercises={filteredExercises}
        onWatch={setActiveWatchVideo}
        onUploadModal={(ex) => {
          setUploadModalExercise(ex);
          setCustomVideoForm({
            title: `${user?.gym?.name || 'Our Gym'} — ${ex.name} Technique`,
            provider: 'youtube',
            video_url: '',
            creator_name: user?.name || '',
            attribution_text: '',
            set_as_active_override: true,
          });
        }}
        onRestoreDefault={handleRestoreDefault}
      />

      <LibraryModals
        activeWatchVideo={activeWatchVideo}
        setActiveWatchVideo={setActiveWatchVideo}
        uploadModalExercise={uploadModalExercise}
        setUploadModalExercise={setUploadModalExercise}
        customVideoForm={customVideoForm}
        setCustomVideoForm={setCustomVideoForm}
        onUploadCustomVideo={handleUploadCustomVideo}
        showSettingsModal={showSettingsModal}
        setShowSettingsModal={setShowSettingsModal}
        settings={settings}
        setSettings={setSettings}
        onSaveSettings={handleSaveSettings}
        isSubmitting={isSubmitting}
        getYouTubeId={getYouTubeId}
      />
    </div>
  );
};

export default ExerciseLibraryPage;
