function Contact({ data }) {
  return (
    <section className="py-section-padding bg-bg-main">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{data.title}</p>
          <h1 className="mt-4 text-4xl font-black text-text-main md:text-5xl">{data.title}</h1>
          <p className="mt-4 text-lg leading-8 text-text-muted">{data.subtitle}</p>
        </div>

        <div className="mx-auto mt-12 max-w-2xl rounded-[28px] border border-text-light/10 bg-bg-surface p-6 shadow-sm md:p-8" role="note">
          <h2 className="text-2xl font-bold text-text-main">{data.notice.title}</h2>
          <p className="mt-4 text-base leading-7 text-text-muted">{data.notice.message}</p>
        </div>
      </div>
    </section>
  );
}

export default Contact;