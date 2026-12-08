'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { useIntl } from 'react-intl'
import { Menu, X } from 'lucide-react'
import DetailedBtns from './detailed-btns'

// lg (992px) dan kichik ekranlar uchun: profil, til, tema va logout tugmalari (DetailedBtns)
// burger orqali ochiladigan panelda ko'rsatiladi. Katta ekranda Header DetailedBtns ni o'zi chiqaradi.
export default function MobileMenu() {
    const router = useRouter()
    const intl = useIntl()
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useRef(null)

    useEffect(() => {
        if (!isOpen) return undefined
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false)
            }
        }
        const handleEscape = (event) => {
            if (event.key === 'Escape') setIsOpen(false)
        }
        document.addEventListener('mousedown', handleClickOutside)
        document.addEventListener('keydown', handleEscape)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('keydown', handleEscape)
        }
    }, [isOpen])

    useEffect(() => {
        const close = () => setIsOpen(false)
        router.events.on('routeChangeStart', close)
        return () => router.events.off('routeChangeStart', close)
    }, [router.events])

    return (
        <div className="relative lg:hidden shrink-0" ref={containerRef}>
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-expanded={isOpen}
                aria-label={intl.formatMessage({ id: 'menu' })}
                className="w-9 h-9 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
                {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {isOpen && (
                <div className="absolute right-0 top-full mt-3 z-50 w-max max-w-[calc(100vw-2.5rem)] p-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-lg">
                    <DetailedBtns />
                </div>
            )}
        </div>
    )
}
