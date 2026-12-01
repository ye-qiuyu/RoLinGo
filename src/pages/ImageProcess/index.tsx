import { useNavigate } from 'react-router-dom';
import { useEffect, useCallback, useState } from 'react';
import useImageStore from '../../store/imageStore';
import { analyzeImage } from '../../services/visionService';
import { AutoImageAnnotation } from '../../components/AutoImageAnnotation';
import { Role, VisionAnalysisResult } from '../../types';
import styles from './index.module.css';

const roles: { id: Role; name: string; description: string }[] = [
  { id: 'Robot', name: '机器人', description: '精确的分析系统' },
  { id: 'RealPerson', name: '真人', description: '自然的对话风格' },
  { id: 'ProProfessor', name: '专业教授', description: '专业严谨的表达' },
  { id: 'SmallTalker', name: '闲聊者', description: '轻松活泼的语气' },
  { id: 'FunnyBone', name: '幽默者', description: '诙谐有趣的表达' },
];

const initialReplyIndices: Record<Role, number> = {
  Robot: 0, RealPerson: 0, ProProfessor: 0, SmallTalker: 0, FunnyBone: 0,
};
const angleLabels = { action: '动作与互动', environment: '环境与氛围', detail: '细节与观察' };

const ImageProcess = () => {
  const navigate = useNavigate();
  const imageData = useImageStore(state => state.imageData);
  const clearImageData = useImageStore(state => state.clearImageData);
  const [selectedRole, setSelectedRole] = useState<Role>('RealPerson');
  const [replyIndices, setReplyIndices] = useState<Record<Role, number>>(initialReplyIndices);
  const [analysis, setAnalysis] = useState<VisionAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!imageData) {
      navigate('/');
      return;
    }
    let cancelled = false;
    setIsAnalyzing(true);
    setError(null);
    setAnalysis(null);
    setSelectedRole('RealPerson');
    setReplyIndices({ ...initialReplyIndices });
    analyzeImage(imageData)
      .then(result => { if (!cancelled) setAnalysis(result); })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : '图片分析失败');
      })
      .finally(() => { if (!cancelled) setIsAnalyzing(false); });
    return () => { cancelled = true; };
  }, [imageData, navigate]);

  const handleBack = useCallback(() => {
    clearImageData();
    navigate('/');
  }, [navigate, clearImageData]);

  const handleRoleSelect = (role: Role) => {
    if (!isAnalyzing && analysis?.roleReplies) setSelectedRole(role);
  };
  const replies = analysis?.roleReplies?.[selectedRole] || [];
  const replyIndex = replyIndices[selectedRole];
  const currentReply = replies[replyIndex];
  const handleNextReply = () => {
    if (!isAnalyzing && replies.length > 0) {
      setReplyIndices(previous => ({
        ...previous,
        [selectedRole]: (previous[selectedRole] + 1) % replies.length,
      }));
    }
  };

  if (!imageData) {
    console.log('No image data in render, returning null');
    return null;
  }

  return (
    <div className={styles.container}>
      {/* 顶部导航 */}
      <header className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 z-10">
        <div className="flex items-center h-14 px-4">
          <button 
            onClick={handleBack}
            className="p-2 -ml-2"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          <h1 className="text-xl font-bold flex-1 text-center">RoLingo</h1>
          <div className="w-6"></div>
        </div>
      </header>

      {/* 主要内容区域 */}
      <div className="px-4">
        {/* 图片显示区域 */}
        <div className="bg-gray-100 rounded-lg overflow-hidden mt-4">
          <div className="relative w-full">
            <AutoImageAnnotation
              imageUrl={imageData}
              detections={analysis?.detection || []}
              openaiKeywords={analysis?.keywords || []}
              analysisResult={analysis || undefined}
              className="max-h-[70vh] object-contain"
            />
          </div>
        </div>

        {/* 分析结果显示 */}
        {error && (
          <div className="mt-4 p-4 bg-red-100 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {analysis && (
          <div className="mt-4">
            <div className="text-center">
              <p className="text-2xl font-bold mb-6">{analysis.scene}</p>
            </div>
          </div>
        )}

        {/* 角色选择区域 */}
        <div className={styles.roleSelector}>
          {roles.map((role) => (
            <button
              key={role.id}
              className={`${styles.roleButton} ${selectedRole === role.id ? styles.selected : ''}`}
              onClick={() => handleRoleSelect(role.id)}
              disabled={isAnalyzing || !analysis?.roleReplies}
              title={role.description}
            >
              <div className={styles.roleCircle} />
              <div className={styles.roleName}>{role.name}</div>
            </button>
          ))}
        </div>

        {/* 错误提示 */}
        {error && (
          <div className={styles.error}>
            {error}
          </div>
        )}

        {/* 分析结果显示 */}
        {isAnalyzing ? (
          <div className={styles.analyzing}>
            正在分析图片并准备角色表达...
          </div>
        ) : analysis ? (
          <div className={styles.result}>
            <p className={styles.description} data-testid="role-reply">
              {currentReply?.description || analysis.description}
            </p>
            {currentReply && (
              <p className="text-sm text-gray-500" aria-live="polite" data-testid="reply-counter">
                {replyIndex + 1} / {replies.length} · {angleLabels[currentReply.angle]}
              </p>
            )}
          </div>
        ) : null}

        {/* 底部操作区域 */}
        <div className="p-4 bg-white border-t border-gray-200">
          <div className="flex items-center justify-between max-w-md mx-auto">
            <button className="p-4">
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
              </svg>
            </button>
            <button 
              className={`p-2 rounded-lg flex-1 mx-4 ${
                isAnalyzing 
                  ? 'bg-gray-200 text-gray-500' 
                  : 'bg-blue-500 text-white hover:bg-blue-600 active:bg-blue-700'
              }`}
              disabled={isAnalyzing}
            >
              Try it!
            </button>
            <div className="flex space-x-2">
              <button
                className="p-2 disabled:opacity-40"
                onClick={handleNextReply}
                disabled={isAnalyzing || replies.length === 0}
                aria-label="再次生成"
                title="切换下一条回复（共 3 条）"
              >
                <svg className="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/>
                </svg>
              </button>
              <button className="p-2">
                <svg className="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17 3H7c-1.1 0-2 .9-2 2v16l7-3 7 3V5c0-1.1-.9-2-2-2z"/>
                </svg>
              </button>
              <button className="p-2">
                <svg className="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImageProcess; 