import React, { useState } from 'react';
import {
  ShoppingCart,
  X,
  Plus,
  Minus,
  Trash2,
  MessageCircle,
  CheckCircle2,
} from 'lucide-react';
import { addDoc, collection } from 'firebase/firestore';
import { Book, OrderCartItem, SiteSettings } from '../types/dhushor';
import { db, handleFirestoreError, OperationType, User } from '../lib/firebase';
import { sanitizeWhatsappNumber } from '../lib/defaults';
import { SupabaseSiteSettings } from '../lib/supabase';
import { resolveBookCover } from '../lib/autoCover';
import { isEbookCatalogBook } from '../lib/ecommerce';
import { VerifiedAuthor } from './Icon3D';
import { EngagementBar } from './EngagementBar';

interface BookshelfAndShopProps {
  mode: 'bookshelf' | 'shop';
  books: Book[];
  settings: SiteSettings;
  sbSettings?: SupabaseSiteSettings;
  cart: OrderCartItem[];
  cartOpen: boolean;
  onCloseCart: () => void;
  onAddToCart: (book: Book, format?: 'hardcover' | 'ebook') => void;
  onUpdateQty: (bookId: string, delta: number) => void;
  onRemoveFromCart: (bookId: string) => void;
  onClearCart: () => void;
  onSelectBook: (book: Book) => void;
  user: User | null;
  onRequestSignIn: () => void;
}

export const BookshelfAndShop: React.FC<BookshelfAndShopProps> = ({
  mode,
  books,
  settings,
  sbSettings,
  cart,
  cartOpen,
  onCloseCart,
  onAddToCart,
  onUpdateQty,
  onRemoveFromCart,
  onClearCart,
  onSelectBook,
  user,
  onRequestSignIn,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [zone, setZone] = useState<'dhaka' | 'outside'>('dhaka');
  const [note, setNote] = useState('');
  // Dual order mode: original bKash/Nagad/Rocket/COD + new quick WhatsApp/Firestore order
  const [orderSystem, setOrderSystem] = useState<'classic' | 'new'>('classic');
  const [payMethod, setPayMethod] = useState<'বিকাশ' | 'নগদ' | 'রকেট' | 'ক্যাশ অন ডেলিভারি'>('বিকাশ');
  const [trxId, setTrxId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState('');
  const [orderError, setOrderError] = useState('');

  // Group books into rows of 4 for clean open wooden shelves (NO glass door/mirror overlay)
  const shelfRows: Book[][] = [];
  for (let i = 0; i < books.length; i += 4) {
    shelfRows.push(books.slice(i, i + 4));
  }

  const effectiveDhakaFee = sbSettings?.deliveryDhaka || settings.dhakaDeliveryFee || 70;
  const effectiveOutsideFee = sbSettings?.deliveryOutside || settings.outsideDhakaDeliveryFee || 90;
  const effectiveWhatsapp = sbSettings?.whatsapp || settings.whatsappNumber || '';

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
  const isEbookOnlyCart = cart.length > 0 && cart.every((i) => i.format === 'ebook');
  const deliveryFee = isEbookOnlyCart
    ? 0
    : zone === 'dhaka'
    ? effectiveDhakaFee
    : effectiveOutsideFee;
  const total = subtotal + (cart.length > 0 ? deliveryFee : 0);

  const buildWhatsappUrl = () => {
    const wa = sanitizeWhatsappNumber(effectiveWhatsapp);
    const lines = [
      isEbookOnlyCart
        ? `আসসালামু আলাইকুম, আমি মামার বই থেকে ই-বুক কিনতে চাই:`
        : `আসসালামু আলাইকুম, আমি মামার বই থেকে বই অর্ডার করতে চাই:`,
      ...cart.map(
        (c, idx) =>
          `${idx + 1}. ${c.title}${c.format === 'ebook' ? ' [ই-বুক]' : ''} x ${c.qty} = ৳${c.price * c.qty}`
      ),
      `সাবটোটাল: ৳${subtotal}`,
      isEbookOnlyCart
        ? `ডেলিভারি চার্জ: নেই (ডিজিটাল ই-বুক)`
        : `ডেলিভারি (${zone === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}): ৳${deliveryFee}`,
      `সর্বমোট: ৳${total}`,
      orderSystem === 'classic'
        ? `পেমেন্ট মাধ্যম: ${isEbookOnlyCart && payMethod === 'ক্যাশ অন ডেলিভারি' ? 'বিকাশ' : payMethod}`
        : 'অর্ডার মাধ্যম: নতুন দ্রুত অর্ডার',
      orderSystem === 'classic' && payMethod !== 'ক্যাশ অন ডেলিভারি' && trxId ? `TrxID: ${trxId}` : '',
      customerName ? `নাম: ${customerName}` : '',
      phone ? `ফোন: ${phone}` : '',
      !isEbookOnlyCart && address ? `ঠিকানা: ${address}` : '',
      note ? `নোট: ${note}` : '',
    ].filter(Boolean);
    return `https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const submitFirestoreOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError('');
    setOrderSuccess('');
    if (!user) {
      onRequestSignIn();
      return;
    }
    const effectiveAddress = isEbookOnlyCart
      ? address.trim() || 'ডিজিটাল ই-বুক ডেলিভারি'
      : address.trim();
    if (!customerName.trim() || !phone.trim() || (!isEbookOnlyCart && !effectiveAddress)) {
      setOrderError(
        isEbookOnlyCart ? 'নাম ও মোবাইল নম্বর আবশ্যক।' : 'নাম, ফোন নম্বর ও ঠিকানা আবশ্যক।'
      );
      return;
    }
    if (cart.length === 0) return;

    const effectiveMethod =
      isEbookOnlyCart && payMethod === 'ক্যাশ অন ডেলিভারি' ? 'বিকাশ' : payMethod;

    if (orderSystem === 'classic' && effectiveMethod !== 'ক্যাশ অন ডেলিভারি' && !trxId.trim()) {
      setOrderError(
        isEbookOnlyCart
          ? 'ই-বুক কেনার জন্য বিকাশ / নগদ / রকেট পেমেন্ট করে TrxID দিন।'
          : 'বিকাশ / নগদ / রকেট পেমেন্টে TrxID দেওয়া আবশ্যক। অথবা ক্যাশ অন ডেলিভারি বেছে নিন।'
      );
      return;
    }

    setSubmitting(true);
    try {
      const paymentMeta =
        orderSystem === 'classic'
          ? `পেমেন্ট: ${effectiveMethod}${effectiveMethod !== 'ক্যাশ অন ডেলিভারি' ? ` | TrxID: ${trxId.trim()}` : ''}`
          : 'নতুন অর্ডার সিস্টেম';
      const typeMeta = isEbookOnlyCart ? '[ই-বুক অর্ডার]' : '[হার্ডকভার/ক্যাশ অন ডেলিভারি]';
      const combinedNote = [typeMeta, paymentMeta, note.trim()].filter(Boolean).join(' — ');
      await addDoc(collection(db, 'orders'), {
        userUid: user.uid,
        customerName: customerName.trim(),
        phone: phone.trim(),
        address: effectiveAddress,
        zone,
        deliveryFee,
        subtotal,
        total,
        items: cart,
        note: combinedNote,
        status: 'pending',
        createdAt: Date.now(),
      });
      setOrderSuccess(
        isEbookOnlyCart
          ? 'ই-বুক অর্ডার জমা হয়েছে! অ্যাডমিন কনফার্ম করলে আপনার প্রোফাইলের «আমার ডাউনলোড»-এ ডাউনলোড ও পড়ার বাটন চালু হবে।'
          : 'আপনার অর্ডার সফলভাবে জমা হয়েছে! দ্রুত যাচাই করে যোগাযোগ করা হবে।'
      );
      onClearCart();
      setCustomerName('');
      setPhone('');
      setAddress('');
      setNote('');
      setTrxId('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'orders');
      } catch {
        setOrderError('অর্ডার জমা দিতে সমস্যা হয়েছে। চাইলে WhatsApp-এ অর্ডার পাঠাতে পারেন।');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {mode === 'bookshelf' ? (
        <section className="space-y-8 perspective-stage">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif-bn">উন্মুক্ত ৩ডি বইঘর (Bookshelf)</h2>
            <p className="text-sm text-[var(--dp-muted)] mt-1">
              কোনো কাচের আবরণ ছাড়াই আন্তর্জাতিক মানের থ্রিডি কাঠের তাকে সাজানো ই-বুক ও প্রকাশিত বইসমূহ
            </p>
          </div>

          {books.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
              এখনো কোনো বই যোগ করা হয়নি।
            </div>
          ) : (
            <div className="space-y-12 pt-4">
              {shelfRows.map((row, rIdx) => (
                <div key={rIdx} className="space-y-0">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 px-4 sm:px-8 items-end pb-1">
                    {row.map((book) => (
                      <div
                        key={book.id}
                        className="book-3d-wrap flex flex-col items-center text-center group"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectBook(book)}
                          className="book-3d w-full max-w-[168px] aspect-[2/3] rounded-r-xl rounded-l-[3px] overflow-hidden border border-black/20 bg-[#1b2748] cursor-pointer relative"
                        >
                          <img
                            src={resolveBookCover(book)}
                            alt={book.title}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                  {/* Clean Open 3D Wooden Shelf Plank (no glass door / mirror overlay) */}
                  <div className="wooden-shelf-plank w-full" />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 px-4 sm:px-8 pt-4">
                    {row.map((book) => (
                      <div key={`lbl-${book.id}`} className="text-center space-y-2">
                        <div>
                          <button
                            type="button"
                            onClick={() => onSelectBook(book)}
                            className="font-bold text-sm line-clamp-1 hover:text-[var(--dp-accent)] cursor-pointer"
                          >
                            {book.title}
                          </button>
                          <p className="text-xs text-[var(--dp-muted)]">
                            <VerifiedAuthor name={book.author} tickSize={12} />
                          </p>
                        </div>
                        <EngagementBar
                          targetType="book"
                          targetId={book.id}
                          title={book.title}
                          author={book.author}
                          summary={book.description}
                          kindLabel={book.category || 'বই'}
                          firestoreCollection="books"
                          user={user}
                          onRequestSignIn={onRequestSignIn}
                          variant="compact"
                          onOpenCommentsExternal={() => onSelectBook(book)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-6 perspective-stage">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold font-serif-bn">বইয়ের দোকান (হার্ডকপি ও ই-বুক)</h2>
              <p className="text-sm text-[var(--dp-muted)] mt-1">
                হার্ডকপিতে ক্যাশ অন ডেলিভারি (ঢাকার ভেতরে ৳{settings.dhakaDeliveryFee}, বাইরে ৳
                {settings.outsideDhakaDeliveryFee}) · ই-বুকে ডেলিভারি চার্জ ফ্রি
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {books.map((book) => (
              <div
                key={book.id}
                className="card-3d-elevate rounded-3xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="py-6 px-4 bg-gradient-to-b from-[var(--dp-surface-alt)] to-[var(--dp-surface)] flex items-center justify-center cursor-pointer"
                >
                  <div className="book-3d-wrap">
                    <div className="book-3d w-36 h-52 rounded-r-xl overflow-hidden bg-[#101a36] border border-black/20">
                      <img
                        src={resolveBookCover(book)}
                        alt={book.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-[11px] font-semibold tracking-wide text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                      {book.category}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="text-left block w-full cursor-pointer group"
                    >
                      <h3 className="font-serif-bn font-bold text-lg mt-1 group-hover:text-[var(--dp-accent-dark)] transition">
                        {book.title}
                      </h3>
                    </button>
                    <p className="text-xs text-[var(--dp-muted)] flex items-center gap-1 mt-0.5">
                      <span>লেখক:</span>
                      <VerifiedAuthor name={book.author} tickSize={12} />
                    </p>
                    <p className="text-xs text-[var(--dp-muted)] mt-2 line-clamp-2">
                      {book.description}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-[var(--dp-border)]">
                    <div className="flex items-baseline justify-between gap-2 tabular-nums">
                      <div>
                        <span className="text-lg font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
                          {book.price > 0 ? `৳ ${book.price}` : 'বিনামূল্যে'}
                        </span>
                        {book.originalPrice && book.originalPrice > book.price && (
                          <span className="text-xs line-through text-[var(--dp-muted)] ml-2">
                            ৳ {book.originalPrice}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectBook(book)}
                        className="text-xs font-bold text-[var(--dp-heading)] hover:text-[var(--dp-accent-dark)] cursor-pointer"
                      >
                        বিস্তারিত দেখুন →
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {(() => {
                        const isEbook = isEbookCatalogBook(book);
                        if (book.price <= 0) {
                          return (
                            <button
                              type="button"
                              onClick={() => onSelectBook(book)}
                              className="btn-3d-gold flex-1 py-2 px-3 rounded-xl text-white text-xs font-bold cursor-pointer"
                            >
                              ডাউনলোড ও অনলাইনে পড়ুন
                            </button>
                          );
                        }
                        if (isEbook) {
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() => onSelectBook(book)}
                                className="tile-3d py-2 px-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]/70 text-[var(--dp-heading)] text-xs font-bold cursor-pointer"
                              >
                                প্রিভিউ
                              </button>
                              <button
                                type="button"
                                onClick={() => onAddToCart(book, 'ebook')}
                                className="btn-3d-gold flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-bold cursor-pointer"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" />
                                <span>ই-বুকটি কিনুন</span>
                              </button>
                            </>
                          );
                        }
                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => onSelectBook(book)}
                              className="tile-3d py-2 px-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)]/70 text-[var(--dp-heading)] text-xs font-bold cursor-pointer"
                            >
                              বিস্তারিত
                            </button>
                            <button
                              type="button"
                              disabled={!book.stock}
                              onClick={() => onAddToCart(book, 'hardcover')}
                              className="btn-3d flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold hover:opacity-90 disabled:opacity-40 cursor-pointer"
                            >
                              <ShoppingCart className="w-3.5 h-3.5 text-[var(--dp-accent)]" />
                              <span>{book.stock ? 'এখনই অর্ডার করুন' : 'স্টক শেষ'}</span>
                            </button>
                          </>
                        );
                      })()}
                    </div>
                    <div className="pt-2 border-t border-[var(--dp-border)]/60">
                      <EngagementBar
                        targetType="book"
                        targetId={book.id}
                        title={book.title}
                        author={book.author}
                        summary={book.description}
                        kindLabel={book.category || 'বই'}
                        firestoreCollection="books"
                        user={user}
                        onRequestSignIn={onRequestSignIn}
                        variant="compact"
                        onOpenCommentsExternal={() => onSelectBook(book)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Slide-out Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-[var(--dp-surface)] border-l border-[var(--dp-border)] h-full flex flex-col shadow-2xl">
            <div className="p-4 border-b border-[var(--dp-border)] flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-lg">
                <ShoppingCart className="w-5 h-5 text-[var(--dp-accent)]" />
                <span>বইয়ের ঝুড়ি ({cart.length})</span>
              </div>
              <button
                type="button"
                onClick={onCloseCart}
                className="p-1.5 rounded-lg hover:bg-[var(--dp-surface-alt)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {orderSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{orderSuccess}</span>
                </div>
              )}
              {orderError && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-300 text-xs">
                  {orderError}
                </div>
              )}

              {cart.length === 0 ? (
                <div className="py-12 text-center text-sm text-[var(--dp-muted)]">
                  আপনার ঝুড়ি এখনো খালি।
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div
                        key={item.bookId}
                        className="p-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface-alt)] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate">
                            {item.title}{' '}
                            {item.format === 'ebook' && (
                              <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300">
                                [ই-বুক]
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[var(--dp-accent)]">
                            ৳ {item.price} × {item.qty} = ৳ {item.price * item.qty}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.bookId, -1)}
                            className="p-1 rounded bg-[var(--dp-surface)] border border-[var(--dp-border)] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.bookId, 1)}
                            className="p-1 rounded bg-[var(--dp-surface)] border border-[var(--dp-border)] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveFromCart(item.bookId)}
                            className="p-1 rounded text-red-500 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={submitFirestoreOrder} className="space-y-3.5 pt-2 border-t border-[var(--dp-border)]">
                    {/* Dual Order System Switcher: Classic (Original bKash/Nagad/Rocket/COD) + New System */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--dp-surface-alt)] border border-[var(--dp-border)]">
                      <button
                        type="button"
                        onClick={() => setOrderSystem('classic')}
                        className={`py-2 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                          orderSystem === 'classic'
                            ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                            : 'text-[var(--dp-ink)]'
                        }`}
                      >
                        আগের সিস্টেম (বিকাশ/নগদ)
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderSystem('new')}
                        className={`py-2 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                          orderSystem === 'new'
                            ? 'bg-[var(--dp-navy)] text-[#fbf7ee]'
                            : 'text-[var(--dp-ink)]'
                        }`}
                      >
                        নতুন সিস্টেম (দ্রুত অর্ডার)
                      </button>
                    </div>

                    {orderSystem === 'classic' && (
                      <div className="space-y-3 p-3.5 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-bg)]">
                        {payMethod !== 'ক্যাশ অন ডেলিভারি' ? (
                          <>
                            <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-semibold">
                              <div className="p-2 rounded-xl bg-[var(--dp-surface)] border border-[var(--dp-border)]">
                                <div className="font-bold text-[var(--dp-accent)]">১</div>
                                <div>Send Money করুন</div>
                              </div>
                              <div className="p-2 rounded-xl bg-[var(--dp-surface)] border border-[var(--dp-border)]">
                                <div className="font-bold text-[var(--dp-accent)]">২</div>
                                <div>TrxID লিখুন</div>
                              </div>
                              <div className="p-2 rounded-xl bg-[var(--dp-surface)] border border-[var(--dp-border)]">
                                <div className="font-bold text-[var(--dp-accent)]">৩</div>
                                <div>অনুমোদনের পর পাবেন</div>
                              </div>
                            </div>

                            <div className="text-xs leading-relaxed text-[var(--dp-ink)] bg-[var(--dp-surface-alt)]/70 p-2.5 rounded-xl border border-[var(--dp-border)]">
                              <div>
                                বিকাশ: <strong>{sbSettings?.bkash || '—'}</strong> · নগদ:{' '}
                                <strong>{sbSettings?.nagad || '—'}</strong>
                                {sbSettings?.rocket ? (
                                  <>
                                    {' '}· রকেট: <strong>{sbSettings.rocket}</strong>
                                  </>
                                ) : null}
                              </div>
                              <div className="mt-1">
                                মোট <strong>৳ {total}</strong> পাঠিয়ে নিচে TrxID দিন।
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="text-xs leading-relaxed bg-[var(--dp-surface-alt)]/70 p-2.5 rounded-xl border border-[var(--dp-border)]">
                            💵 <strong>ক্যাশ অন ডেলিভারি:</strong> বই হাতে পেয়ে টাকা দিন। আমরা ফোনে অর্ডার কনফার্ম করব।
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-xs font-bold text-[var(--dp-heading)]">পেমেন্ট মাধ্যম</label>
                          <select
                            value={isEbookOnlyCart && payMethod === 'ক্যাশ অন ডেলিভারি' ? 'বিকাশ' : payMethod}
                            onChange={(e) =>
                              setPayMethod(
                                e.target.value as 'বিকাশ' | 'নগদ' | 'রকেট' | 'ক্যাশ অন ডেলিভারি'
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm"
                          >
                            <option value="বিকাশ">বিকাশ</option>
                            <option value="নগদ">নগদ</option>
                            <option value="রকেট">রকেট</option>
                            {!isEbookOnlyCart && (
                              <option value="ক্যাশ অন ডেলিভারি">ক্যাশ অন ডেলিভারি</option>
                            )}
                          </select>
                        </div>

                        {(isEbookOnlyCart || payMethod !== 'ক্যাশ অন ডেলিভারি') && (
                          <input
                            type="text"
                            placeholder="TrxID লিখুন *"
                            value={trxId}
                            onChange={(e) => setTrxId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-sm"
                          />
                        )}
                      </div>
                    )}

                    <div className="text-sm font-bold text-[var(--dp-heading)]">
                      {isEbookOnlyCart ? 'ক্রেতার তথ্য (ডিজিটাল ডেলিভারি)' : 'ডেলিভারি তথ্য (ক্যাশ অন ডেলিভারি)'}
                    </div>

                    {!isEbookOnlyCart && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setZone('dhaka')}
                          className={`p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                            zone === 'dhaka'
                              ? 'border-[var(--dp-accent)] bg-[var(--dp-accent)]/10 text-[var(--dp-heading)]'
                              : 'border-[var(--dp-border)]'
                          }`}
                        >
                          ঢাকার ভেতরে (৳{effectiveDhakaFee})
                        </button>
                        <button
                          type="button"
                          onClick={() => setZone('outside')}
                          className={`p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                            zone === 'outside'
                              ? 'border-[var(--dp-accent)] bg-[var(--dp-accent)]/10 text-[var(--dp-heading)]'
                              : 'border-[var(--dp-border)]'
                          }`}
                        >
                          ঢাকার বাইরে (৳{effectiveOutsideFee})
                        </button>
                      </div>
                    )}

                    <input
                      type="text"
                      placeholder="আপনার পূর্ণ নাম *"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />
                    <input
                      type="tel"
                      placeholder="মোবাইল নম্বর *"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />
                    {!isEbookOnlyCart && (
                      <textarea
                        rows={2}
                        placeholder="পূর্ণ ডেলিভারি ঠিকানা *"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                      />
                    )}
                    <input
                      type="text"
                      placeholder="অতিরিক্ত নোট (ঐচ্ছিক)"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-bg)] text-sm"
                    />

                    <div className="p-3 rounded-xl bg-[var(--dp-surface-alt)] space-y-1 text-xs tabular-nums">
                      <div className="flex justify-between">
                        <span>{isEbookOnlyCart ? 'ই-বুকের মূল্য:' : 'বইয়ের মূল্য:'}</span>
                        <span>৳ {subtotal}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>ডেলিভারি চার্জ:</span>
                        <span>{isEbookOnlyCart ? 'ফ্রি (ডিজিটাল)' : `৳ ${deliveryFee}`}</span>
                      </div>
                      <div className="flex justify-between font-bold text-sm pt-1 border-t border-[var(--dp-border)]">
                        <span>সর্বমোট:</span>
                        <span className="text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">৳ {total}</span>
                      </div>
                    </div>

                    <div className="space-y-2 pt-1">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-2.5 rounded-xl bg-[var(--dp-navy)] text-[#fbf7ee] font-bold text-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      >
                        {user
                          ? submitting
                            ? 'অর্ডার পাঠানো হচ্ছে...'
                            : 'অর্ডার পাঠান / নিশ্চিত করুন'
                          : 'Google লগইন করে অর্ডার করুন'}
                      </button>

                      {effectiveWhatsapp && (
                        <a
                          href={buildWhatsappUrl()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-emerald-700"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>সরাসরি WhatsApp-এ অর্ডার করুন</span>
                        </a>
                      )}
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
