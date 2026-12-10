import PlaceMap from '../components/PlaceMap';
import { guides } from '../lib/data';

export default function BigPicture() {
  return (
    <>
      <h1>🗺️ 큰 그림: 코드가 지나가는 4개의 장소</h1>
      <p className="lead">
        Git이 헷갈리는 이유의 대부분은 <strong>"지금 내 코드가 어디 있는지"</strong> 모르기 때문이에요. 조별과제
        보고서로 생각해 봐요.
      </p>
      <PlaceMap />
      <p className="pull-note">← 반대로 공유 드라이브의 최신본을 받아 올 땐 <code>git pull</code></p>
      <table>
        <thead>
          <tr>
            <th>장소</th>
            <th>정식 이름</th>
            <th>조별과제로 치면</th>
            <th>들어가는 방법</th>
          </tr>
        </thead>
        <tbody>
          {guides.places.map((p) => (
            <tr key={p.id}>
              <td>
                <strong>{p.name}</strong>
              </td>
              <td>{p.en}</td>
              <td>{p.analogy}</td>
              <td>
                <code>{p.command}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="summary">한 줄 정리: 고치고(작업 폴더) → 고르고(add) → 저장하고(commit) → 올린다(push).</p>
      <a className="btn" href="#/compare">
        다음: 헷갈리는 쌍 비교하기 →
      </a>
    </>
  );
}
