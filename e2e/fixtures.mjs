// Canned API responses in the shapes Unsplash and Pexels document. Used by the
// stand-in server for browser tests (mock-apis.mjs) and by the unit tests.

export const unsplashPage = {
  total: 2,
  total_pages: 1,
  results: [
    {
      id: "LBI7cgq3pbM",
      width: 3024,
      height: 4032,
      description: null,
      alt_description: "orange tabby kitten on brown wooden table",
      urls: {
        raw: "https://images.unsplash.com/photo-1574158622682-e40e69881006?ixid=M3wxMjA3fDB8MXxzZWFyY2h8MXx8a2l0dGVu&ixlib=rb-4.0.3",
        regular:
          "https://images.unsplash.com/photo-1574158622682-e40e69881006?w=1080",
      },
      links: {
        html: "https://unsplash.com/photos/orange-tabby-kitten-LBI7cgq3pbM",
        download_location:
          "https://api.unsplash.com/photos/LBI7cgq3pbM/download",
      },
      user: {
        name: "Kim Davies",
        links: { html: "https://unsplash.com/@kimdavies" },
      },
    },
    {
      id: "Tn8DLxwuDMA",
      width: 4000,
      height: 6000,
      description: "Sleepy",
      alt_description: null,
      urls: {
        raw: "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?ixid=M3wxMjA3fDB8MXxzZWFyY2h8Mnx8a2l0dGVu",
      },
      links: { html: "https://unsplash.com/photos/Tn8DLxwuDMA" },
      user: {
        name: "Lee Wong",
        links: { html: "https://unsplash.com/@leewong" },
      },
    },
    // entries the site must refuse: an image on another host, and no author
    {
      id: "badhost0001",
      width: 100,
      height: 100,
      urls: { raw: "https://evil.example/tracker.gif?ixid=1" },
      links: { html: "https://unsplash.com/photos/badhost0001" },
      user: { name: "Mallory", links: { html: "https://unsplash.com/@m" } },
    },
    {
      id: "noauthor001",
      width: 100,
      height: 100,
      urls: { raw: "https://images.unsplash.com/photo-1?ixid=1" },
      links: { html: "https://unsplash.com/photos/noauthor001" },
      user: {},
    },
  ],
};

export const pexelsPage = {
  page: 1,
  per_page: 80,
  total_results: 1,
  photos: [
    {
      id: 1170986,
      width: 3456,
      height: 5184,
      url: "https://www.pexels.com/photo/grey-kitten-on-floor-1170986/",
      photographer: "Sam Rivera",
      photographer_url: "https://www.pexels.com/@samrivera",
      alt: "grey kitten on floor",
      src: {
        original:
          "https://images.pexels.com/photos/1170986/pexels-photo-1170986.jpeg",
        large:
          "https://images.pexels.com/photos/1170986/pexels-photo-1170986.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
      },
    },
    // refused: image hosted somewhere else
    {
      id: 42,
      width: 10,
      height: 10,
      url: "https://www.pexels.com/photo/x-42/",
      photographer: "Mallory",
      photographer_url: "https://www.pexels.com/@m",
      alt: "x",
      src: { original: "http://images.pexels.com.evil.example/x.jpeg" },
    },
  ],
};
