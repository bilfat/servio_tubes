"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowBendUpLeft,
  CaretDown,
  Copy,
  PencilSimple,
  Trash,
} from "@phosphor-icons/react";

export interface ReplySnapshotView {
  id: string;
  sender_id?: string;
  sender_name?: string;
  type?: string;
  body?: string | null;
  media_url?: string | null;
}

interface ChatBubbleWrapperProps {
  messageId: string;
  isMe: boolean;
  canInteract: boolean;
  isDeletedForEveryone: boolean;
  canEdit: boolean;
  canCopy: boolean;
  isHighlighted?: boolean;
  onReply: () => void;
  onEdit: () => void;
  onCopy: () => void;
  onDeleteForMe: () => void;
  onDeleteForEveryone: () => void;
  children: React.ReactNode;
}

export function ChatBubbleWrapper({
  messageId,
  isMe,
  canInteract,
  isDeletedForEveryone,
  canEdit,
  canCopy,
  isHighlighted = false,
  onReply,
  onEdit,
  onCopy,
  onDeleteForMe,
  onDeleteForEveryone,
  children,
}: ChatBubbleWrapperProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteMode, setConfirmDeleteMode] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{
    active: boolean;
    lockedAxis: "x" | "y" | null;
    startX: number;
    startY: number;
    currentDx: number;
  }>({
    active: false,
    lockedAxis: null,
    startX: 0,
    startY: 0,
    currentDx: 0,
  });

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmDeleteMode(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [menuOpen]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!canInteract || isDeletedForEveryone || e.touches.length !== 1) return;
    const touch = e.touches[0];
    swipeRef.current = {
      active: true,
      lockedAxis: null,
      startX: touch.clientX,
      startY: touch.clientY,
      currentDx: 0,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!swipeRef.current.active || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - swipeRef.current.startX;
    const dy = touch.clientY - swipeRef.current.startY;

    if (swipeRef.current.lockedAxis === null) {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
        swipeRef.current.lockedAxis = "y";
        return;
      }
      if (dx > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        swipeRef.current.lockedAxis = "x";
        setIsDragging(true);
      } else {
        return;
      }
    }

    if (swipeRef.current.lockedAxis === "x") {
      const clamped = Math.max(0, Math.min(72, dx));
      swipeRef.current.currentDx = clamped;
      setDragX(clamped);
    }
  };

  const handleTouchEnd = () => {
    if (!swipeRef.current.active) return;
    const dx = swipeRef.current.currentDx;
    swipeRef.current.active = false;
    swipeRef.current.lockedAxis = null;
    swipeRef.current.currentDx = 0;
    setIsDragging(false);
    setDragX(0);
    if (dx >= 52 && canInteract && !isDeletedForEveryone) {
      onReply();
    }
  };

  // Mouse drag support for desktop users trying swipe-to-reply.
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (!canInteract || isDeletedForEveryone) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, textarea, img")) return;
    swipeRef.current = {
      active: true,
      lockedAxis: null,
      startX: e.clientX,
      startY: e.clientY,
      currentDx: 0,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !swipeRef.current.active) return;
    const dx = e.clientX - swipeRef.current.startX;
    const dy = e.clientY - swipeRef.current.startY;
    if (swipeRef.current.lockedAxis === null) {
      if (Math.abs(dy) > 8) {
        swipeRef.current.active = false;
        return;
      }
      if (dx > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        swipeRef.current.lockedAxis = "x";
        setIsDragging(true);
      } else {
        return;
      }
    }
    if (swipeRef.current.lockedAxis === "x") {
      const clamped = Math.max(0, Math.min(72, dx));
      swipeRef.current.currentDx = clamped;
      setDragX(clamped);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    handleTouchEnd();
  };

  const swipeProgress = Math.min(1, dragX / 52);

  return (
    <div
      data-msg-id={messageId}
      className={`group/bubble relative flex flex-col ${isMe ? "items-end" : "items-start"} ${
        isHighlighted ? "rounded-2xl ring-2 ring-emerald-400/80 ring-offset-2 bg-emerald-50/40 transition-all duration-300" : ""
      }`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Reply Swipe Indicator */}
      {dragX > 6 && (
        <div
          className="absolute left-1 top-1/2 -translate-y-1/2 z-0 flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 pointer-events-none"
          style={{
            opacity: swipeProgress,
            transform: `translateY(-50%) scale(${0.75 + swipeProgress * 0.25})`,
          }}
        >
          <ArrowBendUpLeft size={15} weight="bold" />
        </div>
      )}

      <div
        className={`relative max-w-[85%] sm:max-w-[70%] ${isDragging ? "" : "transition-transform duration-150 ease-out"}`}
        style={{ transform: dragX > 0 ? `translateX(${dragX}px)` : undefined }}
      >
        {children}

        {/* Corner Chevron-Down Action Trigger */}
        {canInteract && (
          <div
            ref={menuRef}
            className="absolute top-1.5 right-1.5 z-20"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmDeleteMode(false);
                setMenuOpen((prev) => !prev);
              }}
              aria-label="Opsi pesan"
              title="Opsi pesan"
              className={`h-6 w-6 rounded-full flex items-center justify-center transition cursor-pointer ${
                menuOpen
                  ? "opacity-100"
                  : "opacity-80 sm:opacity-0 sm:group-hover/bubble:opacity-100 focus:opacity-100"
              } ${
                isMe
                  ? "bg-slate-800/90 text-slate-200 hover:bg-slate-700"
                  : "bg-white/95 text-slate-500 hover:bg-slate-100 border border-slate-200/80 shadow-xs"
              }`}
            >
              <CaretDown size={13} weight="bold" />
            </button>

            {menuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`absolute top-7 ${
                  isMe ? "right-0" : "left-0 sm:right-0 sm:left-auto"
                } min-w-[180px] rounded-xl bg-white border border-slate-200 shadow-lg py-1.5 text-xs text-slate-700 z-30`}
              >
                {!confirmDeleteMode ? (
                  <>
                    {!isDeletedForEveryone && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onReply();
                        }}
                        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-50 text-left cursor-pointer"
                      >
                        <ArrowBendUpLeft size={14} weight="bold" className="text-emerald-600" />
                        <span>Balas</span>
                      </button>
                    )}

                    {canCopy && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onCopy();
                        }}
                        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-50 text-left cursor-pointer"
                      >
                        <Copy size={14} weight="bold" className="text-slate-500" />
                        <span>Salin</span>
                      </button>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onEdit();
                        }}
                        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-50 text-left cursor-pointer"
                      >
                        <PencilSimple size={14} weight="bold" className="text-sky-600" />
                        <span>Edit</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (isMe && !isDeletedForEveryone) {
                          setConfirmDeleteMode(true);
                        } else {
                          setMenuOpen(false);
                          onDeleteForMe();
                        }
                      }}
                      className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-rose-50 text-rose-600 text-left cursor-pointer"
                    >
                      <Trash size={14} weight="bold" />
                      <span>Hapus pesan</span>
                    </button>
                  </>
                ) : (
                  <div className="py-0.5">
                    <div className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                      Pilih opsi hapus
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeleteMode(false);
                        onDeleteForMe();
                      }}
                      className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-50 text-slate-700 text-left cursor-pointer"
                    >
                      <Trash size={13} weight="bold" className="text-slate-500" />
                      <span>Hapus untuk saya</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeleteMode(false);
                        onDeleteForEveryone();
                      }}
                      className="w-full px-3 py-2 flex items-center gap-2 hover:bg-rose-50 text-rose-600 font-semibold text-left cursor-pointer"
                    >
                      <Trash size={13} weight="bold" className="text-rose-600" />
                      <span>Hapus untuk semua orang</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
