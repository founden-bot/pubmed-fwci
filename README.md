# FWCI for Google Scholar, PubMed & arXiv, by Frontier

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25647920.svg)](https://doi.org/10.5281/zenodo.25647920)


A free, open-source browser add-on and Tampermonkey/Violentmonkey userscript that shows **field-weighted citation impact (FWCI)** where researchers already look papers up: in Google Scholar search results, on Google Scholar profiles, on PubMed, and on arXiv. Works on Chrome, Safari, Firefox, and Edge.

![A Google Scholar profile with a Citation impact box above the list and an FWCI under each paper](docs/scholar.png)

FWCI is a paper's citations against those expected for papers of the same field, type and year. 1.00 is what is expected, 2.00 is twice that. A raw count cannot tell a well cited mathematics paper from an ordinary oncology one; this can.

## Install

- **Firefox:** [Add from Firefox Add-ons](https://addons.mozilla.org/firefox/addon/fwci-google-scholar-pubmed/)
- **Microsoft Edge:** [Add from Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/ejfeccdepomlkmjfgebjoggbmlmkgbfk)
- **Chrome, Safari or any other desktop browser (Tampermonkey / Violentmonkey):** [Install fwci-google-scholar.user.js](https://frontierresearch.co/tools/fwci-google-scholar.user.js) (or install directly from `userscript/fwci-google-scholar.user.js` in this repository).

Full guide and live web lookup: [frontierresearch.co/tools/fwci-google-scholar](https://frontierresearch.co/tools/fwci-google-scholar) (Chinese edition: [中文说明](https://frontierresearch.co/tools/fwci-google-scholar/zh)).

## In Google Scholar's search results

- **A line under each result:** its FWCI, and Top 1% or Top 10% when it is. Retracted papers are marked. "Cited by" pages and your library work the same way.
- **Sort the page by FWCI**, and back to Scholar's order, with one button.
- A result is recognised by the DOI, arXiv number or PubMed ID in its link, and otherwise by its whole title and year. A short title without an identifier is left alone.

![Google Scholar results with an FWCI under each paper](docs/search.png)

## On a Google Scholar profile

- **A Citation impact box:** the average FWCI of the researcher's papers, how many are among the 10% most cited of their field, type and year, and the share of citing papers written by others.
- **A line under each paper:** its FWCI, and Top 1% or Top 10% when it is. Retracted papers are marked.
- **Sort the list by FWCI**, and back to Scholar's order, with one button.

The profile's owner is found by the papers: the add-on looks up a few titles and takes the author who wrote them and carries the profile's name. A record that OpenAlex holds in two parts is read as one.

## On PubMed and arXiv

- **PubMed search results, similar articles and "cited by" lists:** one line under each paper, for example `FWCI 3.21 · Top 10% · 214 citations`, and a button that sorts the page by FWCI.
- **PubMed paper pages and arXiv abstract pages (`arxiv.org/abs/*` in the userscript):** a Citation impact box with the same figures in words, how many of the citing papers share no author with it, retraction warnings, and links to a fuller check, citation alerts and its authors' records on [Frontier](https://frontierresearch.co/check).

![PubMed results sorted by FWCI, with a line of figures under each paper](docs/results.png)

## What it reads and what it sends

- It runs on Google Scholar, `pubmed.ncbi.nlm.nih.gov`, and (in the userscript) `arxiv.org/abs/*` only, and keeps cached figures in your browser's own storage.
- It sends only the identifiers of the papers on the page (DOI, arXiv number, PubMed ID), or the titles of those without one and of up to eight papers of a profile, to [OpenAlex](https://openalex.org), a nonprofit index of research, with no cookie and no address of the page.
- It opens and reads nothing more of Google Scholar, PubMed, or arXiv than the page in front of you.
- Frontier gets nothing. A page of ours opens only when you click its link. The whole [privacy policy](PRIVACY.md).

These figures are OpenAlex's. Scopus and SciVal calculate an FWCI from their own index, so theirs differ, and OpenAlex counts fewer citing documents than Google Scholar. It calculates no FWCI for some document types and very new papers.

This tool is not made or endorsed by Google, the National Library of Medicine, or arXiv.

## Build and test

```sh
sh build.sh               # dist/fwci-scholar-pubmed.zip, from addon/ as it is: no bundler, no minified code
node --test test/*.mjs
```

## 中文

在 Google Scholar 检索结果与学者主页、PubMed 和 arXiv 上直接显示论文的 **FWCI（领域加权引用影响力）**。支持 Microsoft Edge 扩展，或通过 Tampermonkey / Violentmonkey 在 Chrome、Safari 和 Firefox 上一键安装油猴脚本（[fwci-google-scholar.user.js](https://frontierresearch.co/tools/fwci-google-scholar.user.js)）。检索结果：每篇论文下显示 FWCI 和前 1%、前 10% 标记，并可按 FWCI 排序。学者主页：平均 FWCI、前 10% 论文、他引比例，每篇论文下显示 FWCI，并可按 FWCI 排序。PubMed 与 arXiv 论文页：显示 FWCI、引用百分位、被引次数、他引比例，并标出已撤稿论文。界面随浏览器语言自动显示中文或英文。

数据来自非营利科研索引 OpenAlex，发送的只有页面上论文的编号（DOI、arXiv 编号或 PubMed ID）或标题；检索词和账号信息不会发送，Frontier 不会收到任何信息。

MIT licence. Questions and wrong figures: please open an issue with the profile's address or the PubMed/arXiv ID.


## Preprints (arXiv, bioRxiv & medRxiv) and Grant / EB-1A Dossiers (v1.3.0)

The Tampermonkey/Violentmonkey userscript (`userscript/fwci-google-scholar.user.js`, v1.3.0) also runs on **arXiv**, **bioRxiv**, and **medRxiv** paper pages, displaying live OpenAlex FWCI, citation percentile, independent citation share, and retraction alerts.

On Google Scholar author profiles and paper panels, one click opens:
- [Grant, tenure & EB-1A citation dossier preview](https://frontierresearch.co/grant-impact) ($49 once, PDF + Word `.docx` + CSV)
- [Lab & Grant Team annual plans](https://frontierresearch.co/subscriptions) ($590-$1,190/yr, 5 seats, 10 to 30 dossiers)
- [BibTeX & retraction checker](https://frontierresearch.co/check/bibtex)
