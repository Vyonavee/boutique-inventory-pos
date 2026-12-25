import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Camera } from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  deleteProductPhoto,
  messageOf,
  uploadProductPhoto,
} from '../lib/photos'
import type { Product } from '../lib/types'

export function ProductForm({
  product,
  categories,
  onSaved,
  onCancel,
}: {
  product: Product | null
  categories: string[]
  onSaved: (warning?: string) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(product?.name ?? '')
  const [category, setCategory] = useState(product?.category ?? '')
  const [buying, setBuying] = useState(product ? String(product.buying_price) : '')
  const [selling, setSelling] = useState(product ? String(product.selling_price) : '')
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [removeExisting, setRemoveExisting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // Free the temporary preview link when it changes or the form closes
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const shown = preview ?? (removeExisting ? null : (product?.image_url ?? null))
  const atLoss =
    buying !== '' && selling !== '' && Number(selling) < Number(buying)

  function pickPhoto(file: File | undefined) {
    if (!file) return
    setPhoto(file)
    setPreview(URL.createObjectURL(file))
    setRemoveExisting(false)
  }

  function clearPhoto() {
    if (preview) {
      // Discard the new photo and go back to what was saved
      setPhoto(null)
      setPreview(null)
    } else {
      setRemoveExisting(true)
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  function fail(message: string) {
    setBusy(false)
    setError(message)
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError(null)

    const row = {
      name: name.trim(),
      category: category.trim() || null,
      selling_price: Number(selling) || 0,
    }

    let productId = product?.id
    if (product) {
      const changes = removeExisting && !photo ? { ...row, image_url: null } : row
      const { error: updateError } = await supabase
        .from('products')
        .update(changes)
        .eq('id', product.id)
      if (updateError) return fail(updateError.message)
    } else {
      const { data, error: insertError } = await supabase
        .from('products')
        .insert(row)
        .select('id')
        .single()
      if (insertError || !data) {
        return fail(insertError?.message ?? 'Could not save the product.')
      }
      productId = data.id
    }

    // The buying price lives in its own owner-only table
    let warning: string | undefined
    if (productId) {
      const { error: costError } = await supabase
        .from('product_costs')
        .upsert({ product_id: productId, buying_price: Number(buying) || 0 })
      if (costError) {
        warning = `The product was saved, but its buying price was not: ${costError.message}`
      }
    }

    // The product is saved at this point; a photo problem is reported, not fatal
    try {
      if (photo && productId) {
        const url = await uploadProductPhoto(productId, photo)
        const { error: photoError } = await supabase
          .from('products')
          .update({ image_url: url })
          .eq('id', productId)
        if (photoError) throw photoError
        if (product?.image_url) {
          await deleteProductPhoto(product.image_url).catch(() => undefined)
        }
      } else if (removeExisting && product?.image_url) {
        await deleteProductPhoto(product.image_url).catch(() => undefined)
      }
    } catch (err) {
      const photoWarning = `The product was saved, but its photo did not upload: ${messageOf(err)}`
      warning = warning ? `${warning} ${photoWarning}` : photoWarning
    }

    setBusy(false)
    onSaved(warning)
  }

  async function setActive(active: boolean) {
    if (!product) return
    setBusy(true)
    setError(null)
    const { error: updateError } = await supabase
      .from('products')
      .update({ active })
      .eq('id', product.id)
    setBusy(false)
    if (updateError) setError(updateError.message)
    else onSaved()
  }

  return (
    <form onSubmit={save}>
      <div className="photo-field">
        <div className="photo-box">
          {shown ? (
            <img src={shown} alt="" />
          ) : (
            <Camera size={26} aria-hidden="true" />
          )}
        </div>
        <div className="photo-actions">
          <button
            className="btn btn-ghost btn-small"
            type="button"
            onClick={() => fileRef.current?.click()}
          >
            {shown ? 'Change photo' : 'Add photo'}
          </button>
          {shown && (
            <button className="link-btn" type="button" onClick={clearPhoto}>
              {preview ? 'Discard' : 'Remove'}
            </button>
          )}
          <input
            ref={fileRef}
            hidden
            type="file"
            accept="image/*"
            onChange={(e) => pickPhoto(e.target.files?.[0])}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="p-name">Product name</label>
        <input
          id="p-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Floral maxi dress"
          required
        />
      </div>

      <div className="field">
        <label htmlFor="p-category">Category</label>
        <input
          id="p-category"
          list="category-options"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="e.g. Dresses"
        />
        <datalist id="category-options">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="p-buying">Buying price (KES)</label>
          <input
            id="p-buying"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={buying}
            onChange={(e) => setBuying(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="p-selling">Selling price (KES)</label>
          <input
            id="p-selling"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={selling}
            onChange={(e) => setSelling(e.target.value)}
            required
          />
        </div>
      </div>

      {atLoss && (
        <p className="hint">
          The selling price is below the buying price, so each sale loses money.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : product ? 'Save changes' : 'Add product'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>
          Cancel
        </button>
        {product && (
          <button
            className="btn-text-danger"
            type="button"
            disabled={busy}
            onClick={() => setActive(!product.active)}
          >
            {product.active ? 'Archive product' : 'Restore product'}
          </button>
        )}
      </div>
    </form>
  )
}
