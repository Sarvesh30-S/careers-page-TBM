'use client'
import { useState, useRef } from 'react';
import Image from 'next/image';
import { motion, PanInfo } from 'framer-motion';

interface Card {
  id: number;
  src: string;
  zIndex: number;
}

interface ImgStackProps {
  images: string[];
}

export default function ImgStack({ images }: ImgStackProps) {
    const [cards, setCards] = useState<Card[]>(
        images.map((src, index) => ({
            id: index,
            src: src,
            zIndex: 100 - index
        }))
    );
    const [isAnimating, setIsAnimating] = useState<boolean>(false);
    const dragStartPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const minDragDistance: number = 50;

    const getCardStyles = (index: number) => {
        // Cap visual fan depth to 5 stacked cards so large decks stay tidy
        const v = Math.min(index, 4);
        const baseRotation = 2; // Base tilt angle
        const rotationIncrement = 3; // Additional tilt per card
        const offsetIncrement = -12; // Horizontal offset per card
        const verticalOffset = -8; // Vertical offset per card

        return {
            x: v * offsetIncrement,
            y: v * verticalOffset,
            // Keep first card straight (index 0), others get tilt
            rotate: index === 0 ? 0 : -(baseRotation + (v * rotationIncrement)),
            scale: 1,
            opacity: index > 5 ? 0 : 1,
            transition: { duration: 0.45 }
        };
    };

    const handleDragStart = (_: any, info: PanInfo) => {
        dragStartPos.current = { x: info.point.x, y: info.point.y };
    };

    const handleDragEnd = (_: any, info: PanInfo) => {
        const dragDistance = Math.sqrt(
            Math.pow(info.point.x - dragStartPos.current.x, 2) +
            Math.pow(info.point.y - dragStartPos.current.y, 2)
        );

        if (isAnimating) return;

        if (dragDistance < minDragDistance) {
            return;
        }

        setIsAnimating(true);

        setCards(prevCards => {
            const newCards = [...prevCards];
            const cardToMove = newCards.shift()!;
            newCards.push(cardToMove);

            return newCards.map((card, index) => ({
                ...card,
                zIndex: 100 - index
            }));
        });

        setTimeout(() => {
            setIsAnimating(false);
        }, 300);
    };

    return (
        <div
            className="relative flex items-center justify-center w-96 h-96 my-12"
            style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 'min(384px, 100%)',
                height: 'clamp(360px, 52vw, 440px)',
                margin: '24px auto',
            }}
        >
            {cards.map((card: Card, index: number) => {
                const isTopCard = index === 0;
                const cardStyles = getCardStyles(index);
                const canDrag = isTopCard && !isAnimating;

                return (
                    <motion.div
                        key={card.id}
                        className="absolute w-64 origin-bottom-center overflow-hidden rounded-xl shadow-xl bg-white cursor-grab active:cursor-grabbing border border-gray-100"
                        style={{
                            position: 'absolute',
                            width: 'clamp(230px, 60vw, 288px)',
                            aspectRatio: '5 / 7',
                            transformOrigin: 'bottom center',
                            overflow: 'hidden',
                            borderRadius: '14px',
                            backgroundColor: 'var(--panel, #ffffff)',
                            border: '1px solid var(--line, rgba(0, 0, 0, 0.08))',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
                            cursor: canDrag ? 'grab' : 'default',
                            zIndex: card.zIndex,
                            pointerEvents: isTopCard ? 'auto' : 'none',
                            touchAction: 'none',
                        }}
                        animate={cardStyles}
                        drag={canDrag}
                        dragElastic={0.2}
                        dragConstraints={{ left: -150, right: 150, top: -150, bottom: 150 }}
                        dragSnapToOrigin={true}
                        dragTransition={{ bounceStiffness: 600, bounceDamping: 10 }}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                        whileHover={isTopCard ? {
                            scale: 1.04,
                            transition: { duration: 0.2 }
                        } : {}}
                        whileDrag={{
                            scale: 1.08,
                            rotate: 0,
                            zIndex: 200,
                            cursor: 'grabbing',
                            boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                            transition: { duration: 0.1 }
                        }}
                    >
                        <Image
                            src={card.src}
                            alt={`TBM Tribe photo ${card.id + 1}`}
                            fill
                            unoptimized
                            className="object-cover rounded-lg pointer-events-none"
                            style={{
                                objectFit: 'cover',
                                borderRadius: '10px',
                                pointerEvents: 'none',
                            }}
                            sizes="(max-width: 768px) 260px, 300px"
                            draggable={false}
                            priority={index < 2}
                        />
                    </motion.div>
                );
            })}
        </div>
    );
}
