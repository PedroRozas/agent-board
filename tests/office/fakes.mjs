export const fakeContext = () => {
  const calls = []
  const labels = []
  const gradient = { addColorStop: () => {} }
  const target = { calls, labels, canvas: { width: 0, height: 0 } }

  return new Proxy(target, {
    get: (object, property) => {
      if (property in object) {
        return object[property]
      }

      if (property === 'drawImage') {
        return (image, ...args) => {
          labels.push(image.spriteKey ?? '')
          calls.push(['drawImage', image.spriteKey ?? '', ...args])
        }
      }

      if (property === 'createRadialGradient' || property === 'createLinearGradient') {
        return () => gradient
      }

      return (...args) => calls.push([property, ...args])
    },
    set: (object, property, value) => {
      calls.push(['set', property, value])

      return true
    },
  })
}

export const fakeCanvas = (width, height) => ({ canvas: { width, height }, ctx: fakeContext() })
