import React, { useState, useRef, useEffect } from "react";
import { Calendar, MoreHorizontal, Plus, Edit2, Trash2, Crown } from "lucide-react";
import Image from "next/image";
import Tag from "../Tag/Tag";
import Avatar from "../Avatar/Avatar";
import Modal from "../Modal/Modal";
import { useIntl } from "react-intl";

const ProjectCard = ({
  id,
  title,
  description = "",
  tags = [],
  dateRange,
  students = [],
  maxVisibleStudents = 8,
  totalSlots = 8,
  onEdit,
  onDelete,
  onAddStudent,
  onRemoveStudent,
  onToggleLeader,
  onMoveStudent,
  readOnly = false,
  className = "",
  coverImage,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeStudentMenu, setActiveStudentMenu] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const menuRef = useRef(null);
  const intl = useIntl();

  const visibleStudents = students.slice(0, maxVisibleStudents);
  const emptySlotsCount = Math.max(0, totalSlots - visibleStudents.length);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
      // Close student menus when clicking outside
      if (!event.target.closest('.student-avatar-container')) {
        setActiveStudentMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleDragOver = (e) => {
    if (readOnly) return;
    e.preventDefault();
  };

  const handleDragEnter = (e) => {
    if (readOnly) return;
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    if (readOnly) return;
    e.preventDefault();
    setIsDragOver(false);
    try {
      const dataStr = e.dataTransfer.getData("text/plain");
      if (dataStr) {
        const { sourceProjectId, studentId } = JSON.parse(dataStr);
        if (sourceProjectId !== id) {
          onMoveStudent?.(sourceProjectId, studentId, id);
        }
      }
    } catch (err) {
      console.error("Drop error:", err);
    }
  };

  const isDone = tags?.some(t => t.variant === 'done' || t.label === intl.formatMessage({ id: '完了' }));
  return (
    <div className={`relative w-full select-none pt-[60px] ${className}`}>
      {/* 1. Cover Image */}
      <div className={`absolute top-0 left-0 w-full h-[140px] rounded-t-[20px] overflow-hidden z-0 after:absolute after:w-full after:h-full after:top-0 after:left-0 after:bg-black/20 ${isDone ? 'opacity-35 grayscale-[90%]' : ''}`}>
        {coverImage ? (
          <Image
            src={coverImage}
            alt="Cover"
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover"
            priority
            unoptimized={typeof coverImage === 'string' && (coverImage.startsWith('/media/') || coverImage.startsWith('http'))}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-gray-700 to-gray-900" />
        )}
      </div>

      {/* 2. Top Tags - Clearly visible */}
      <div className="absolute top-2 left-2 right-2 z-20 flex flex-wrap items-center gap-1.5">
        {tags.map((tag, idx) => (
          <Tag key={idx} variant={tag.variant}>
            {tag.label}
          </Tag>
        ))}
      </div>

      {/* 3. Dropdown Menu */}
      {!readOnly && (
      <div className="absolute top-[60px] right-1 z-30" ref={menuRef}>
        <button
          onClick={() => setIsMenuOpen((prev) => !prev)}
          className="w-[38px] h-8 bg-white dark:bg-gray-800 text-gray-700 dark:text-white rounded-full flex items-center justify-center shadow-md hover:bg-gray-50 transition-transform active:scale-95"
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>

        {isMenuOpen && (
          <div className="absolute right-0 mt-2 w-36 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
            <button
              onClick={() => {
                setIsMenuOpen(false);
                onEdit?.();
              }}
              className="w-full px-3 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5 text-blue-500" />
              {intl.formatMessage({ id: '編集' })}
            </button>
            <button
              onClick={() => {
                setIsMenuOpen(false);
                onDelete?.();
              }}
              className="w-full px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-500" />
              {intl.formatMessage({ id: '削除' })}
            </button>
          </div>
        )}
      </div>
      )}

      {/* 5. Kontent */}
      <div
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`bg-[url('/images/project-bg.png')] dark:bg-[url('/images/project-dark-bg.png')] bg-cover rounded-2xl w-full flex flex-col pointer-events-auto relative z-10 min-h-[271px] pb-4 transition-all duration-300 ${
          isDone ? 'opacity-50 grayscale-[85%] hover:opacity-80 transition-opacity' : ''
        } ${
          isDragOver 
            ? "ring-4 ring-blue-500 shadow-[0_0_25px_rgba(59,130,246,0.6)] scale-[1.02]" 
            : ""
        }`}
      >
        <div className="px-3 pt-3 pb-3">
          {/* Sana */}
          <div className="flex items-center gap-1.5 text-[#456272] dark:text-gray-400 text-xs font-medium mb-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>{dateRange}</span>
          </div>

          {/* Sarlavha */}
          <button
            type="button"
            onClick={() => setIsDescriptionOpen(true)}
            className="block w-full text-left text-kanri-primary dark:text-white text-base font-bold line-clamp-1 mb-3 hover:underline cursor-pointer"
          >
            {title}
          </button>

          {/* Studentlar va bo'sh slotlar gridi (max 8 ta slot, 4 tadan 2 qator) */}
          <div className="grid grid-cols-4 gap-x-2 gap-y-3">
            {[...visibleStudents].sort((a, b) => {
              if (a.isLeader && !b.isLeader) return -1;
              if (!a.isLeader && b.isLeader) return 1;
              return 0;
            }).map((student, idx) => {
              const isStudentMenuOpen = activeStudentMenu === student.id;
              return (
                <div key={idx} className="flex flex-col items-center relative student-avatar-container">
                  <div
                    onClick={(e) => {
                      if (readOnly) return;
                      e.stopPropagation();
                      setActiveStudentMenu(isStudentMenuOpen ? null : student.id);
                    }}
                    draggable={!readOnly}
                    onDragStart={(e) => {
                      if (readOnly) return;
                      e.stopPropagation();
                      e.dataTransfer.setData("text/plain", JSON.stringify({
                        sourceProjectId: id,
                        studentId: student.id
                      }));
                    }}
                    className="cursor-pointer active:scale-95 transition-transform"
                  >
                    <Avatar
                      src={student.avatar}
                      alt={student.name}
                      size="lg"
                      status={student.status}
                      workStatus={student.workStatus}
                      gradDate={student.gradDate}
                      isLeader={student.isLeader}
                      groupCount={student.groupCount}
                      countryFlag={student.countryFlag}
                    />
                  </div>
                  
                  {!readOnly && isStudentMenuOpen && (
                    <div className={`absolute top-[50px] w-32 bg-white ${
                      // 4 kolonkali grid: chekka kolonkalarda menyu karta tashqarisiga chiqmasin.
                      idx % 4 === 0 ? 'left-0' : idx % 4 === 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                    } dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl shadow-xl py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100`}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveStudentMenu(null);
                          onToggleLeader?.(student.id, student.isLeader);
                        }}
                        className="w-full px-2.5 py-1.5 text-[10px] font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-1.5 transition-colors"
                      >
                        <Crown className="w-3 h-3 text-amber-500 fill-amber-500" />
                        {student.isLeader ? intl.formatMessage({ id: 'リーダー解除' }) : intl.formatMessage({ id: 'リーダーにする' })}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveStudentMenu(null);
                          onRemoveStudent?.(student.id);
                        }}
                        className="w-full px-2.5 py-1.5 text-[10px] font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3 h-3 text-red-500" />
                        {intl.formatMessage({ id: '削除' })}
                      </button>
                    </div>
                  )}

                  <div className="text-center w-full mt-1">
                    <p className="text-[9px] font-bold text-[#122B31] dark:text-gray-200 leading-3 truncate max-w-full">
                      {student.name}
                    </p>
                    <div className="w-full overflow-hidden whitespace-nowrap leading-3 h-4">
                      <p
                        className="inline-block text-[9px] text-[#5C6B82] dark:text-gray-400 "
                        style={{
                          animation: 'marquee 10s linear infinite',
                          display: 'inline-block',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <style>{`
                        @keyframes marquee {
                          0% { transform: translateX(100%); }
                          100% { transform: translateX(-100%); }
                        }
                      `}</style>
                        {student.katakana}
                      </p>
                    </div>
                    <p className="text-[8px] text-[#8897AD] dark:text-gray-500 truncate leading-tight">
                      {student.studentCode}
                    </p>
                  </div>
                </div>
              );
            })}

            {Array.from({ length: emptySlotsCount }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="h-[64px] w-full rounded-[12px] border border-dashed border-[#D0D5DD] dark:border-gray-700 bg-[#F9FAFB] dark:bg-gray-800/50 flex items-center justify-center text-[#98A2B3] dark:text-gray-400 self-start"
              >
                <Plus className="w-5 h-5" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        isOpen={isDescriptionOpen}
        onClose={() => setIsDescriptionOpen(false)}
        title={title}
        size="sm"
      >
        <p className="text-sm text-[#456272] dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
          {description?.trim()
            ? description
            : intl.formatMessage({ id: "projectDescriptionEmpty" })}
        </p>
      </Modal>
    </div>
  );
};

export default ProjectCard;
