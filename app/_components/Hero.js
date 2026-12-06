// 화면 위 흰 "페이퍼" 블록 + 랩캐즘 에셋 일러스트 (가이드북 페이지 느낌)
// art: public/brand/*.svg 이름 (dancers, bulb, laptop, docs, megaphone, desk, mouse, pillar)
export default function Hero({ label, title, art, dark, children, big, className = "" }) {
  return (
    <section className={`paper hero${dark ? " dark" : ""} ${className}`}>
      {art && <img className="art" src={`/brand/${art}.svg`} alt="" aria-hidden />}
      {label && <p className="label">{label}</p>}
      {title && (big ? <h1>{title}</h1> : <h2>{title}</h2>)}
      {children}
    </section>
  );
}
